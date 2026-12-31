"""
!!! WARNING !!!
This code was used for the base idea of the tool and is no longer used but is pulled here for 
historical purposes
"""

import csv
from flask import Flask, jsonify, render_template, request

# -- Globals --------------------------------------------------------------------------------------
app = Flask(__name__, static_folder="static", static_url_path="/static")

CSV_PATH_POKEMON = "data/Emerald-Pokemon.csv"
CSV_PATH_TRAINERS = "data/Emerald-Trainers.csv"
CSV_PATH_DEX = "data/Pokedex.csv"
DEFAULT_DEX_NUMBER = 9999

def load_pokedex_csv(csv_path=CSV_PATH_DEX):
    dex_map = {}
    with open(csv_path, mode="r", encoding="utf-8") as file:
        reader = csv.DictReader(file)
        for row in reader:
            name = (row.get("name") or "").strip()
            raw_dex = (row.get("dex_number") or "").strip()
            if name and raw_dex.isdigit():
                dex_map[name.lower()] = int(raw_dex)
    return dex_map


POKEDEX_BY_NAME = load_pokedex_csv()

# -- Classes --------------------------------------------------------------------------------------

class Pokemon:
    name: str
    item: str
    ability: str
    level: int
    evs: str
    nature: str
    moves: list[str]
    dex_number = int
    
    def __init__(self, name, item, ability, evs, nature, moves, dex_number = DEFAULT_DEX_NUMBER):
        self.name = name
        self.item = item
        self.ability = ability
        self.level = 50
        self.evs = evs
        self.nature = nature
        self.moves = moves
        self.dex_number= dex_number

    def report_evs(self):
        """
        This helper is to sort and cleanup the EVs of the Pokemon and only display the stats that
        are being affected as pokepaste does
        """
        # Sort all EVs in a list and prepare other vairables
        split_evs = self.evs.split("/")
        evs_names = ["HP", "Atk", "Def", "SpA", "SpD", "Spe"]
        report_string = ""

        # Remove all un-affected stats and add the proper anotation to the ones that are
        for ev, name in zip(split_evs, evs_names):
            if ev.strip() != "0":
                report_string += f"{ev} {name} / "
        return report_string[:-3]

    def to_dict(self):
        """
        This helper is to convert the Pokemon object into a dict to be used by Flask to analyze
        """
        evs_text = self.report_evs()
        moves_text = "\n".join(f"- {move}" for move in self.moves if move.strip())
        showdown = (
            f"{self.name} @ {self.item}\n"
            f"Ability: {self.ability}\n"
            f"Level: {self.level}\n"
            f"EVs: {evs_text}\n"
            f"{self.nature} Nature\n"
            f"{moves_text}"
        )
        return {
            "name": self.name,
            "dex_number": self.dex_number,
            "item": self.item,
            "ability": self.ability,
            "level": self.level,
            "evs": evs_text,
            "nature": self.nature,
            "moves": [m for m in self.moves if m.strip()],
            "showdown": showdown,
        }
    
    def print_pokemon(self):
        print(f"{self.name} @ {self.item}\nAbility: {self.ability}\nLevel: {self.level}\nEVs: {self.report_evs()}\n{self.nature} Nature\n{"\n".join(f"- {move}" for move in self.moves)}")
    
class Trainer:
    name: str
    trainer_class: str
    pokemon_ids: list[str]
    pokemon: list[Pokemon]

    def __init__(self, name, trainer_class, pokemon_ids):
        self.name = name
        self.trainer_class = trainer_class
        self.pokemon_ids = pokemon_ids
        self.pokemon = []

    def build_team(self):
        """
        With the Traioner's name and class we can go through and get the pokemon instance they 
        use and list them in the class for later use
        """
        with open(CSV_PATH_POKEMON, mode="r", encoding="utf-8") as file:
            reader = csv.reader(file)
            for row in reader:
                # Grab te correct instance of the pokemon from the data file
                if f"{row[1]} {row[2]}" in self.pokemon_ids:
                    # Check to see if the pokemon has multiple abilites if so create 2 seperate 
                    # pokemon for the trainer object
                    moves = [row[5], row[6], row[7], row[8]]
                    dex_num = POKEDEX_BY_NAME.get(row[1].strip().lower(), DEFAULT_DEX_NUMBER)
                    abilities = (
                        [a.strip() for a in row[9].split(" / ")]
                        if "/" in row[9]
                        else [row[9].strip()]
                    )
                    for ability in abilities:
                        self.pokemon.append(Pokemon(
                            name=row[1],
                            item=row[4],
                            ability=ability,
                            evs=row[10],
                            nature=row[3],
                            moves=moves,
                            dex_number=dex_num,
                        ))

# -- Routes ---------------------------------------------------------------------------------------

@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/trainers", methods=["GET"])
def get_trainers():
    """Returns trainer names grouped by trainer class."""
    grouped = {}
    with open(CSV_PATH_TRAINERS, mode="r", encoding="utf-8") as file:
        reader = csv.reader(file)
        for row in reader:
            # Grab the information of the trainer
            name = row[0].strip()
            trainer_class = row[1].strip()
            grouped.setdefault(trainer_class, [])

            # If it is a new trainer class add it to the list
            if name not in grouped[trainer_class]:
                grouped[trainer_class].append(name)

    # Sort classes alphabetically and keep trainer names in order
    sorted_groups = {
        t_class: grouped[t_class]
        for t_class in sorted(grouped.keys(), key=str.lower)
    }
    return jsonify({"by_class": sorted_groups})


@app.route("/api/team", methods=["POST"])
def get_team():
    """
    Accepts requested trainer and builds the team to return their Pokemon
    """
    requested = request.json.get("trainers", [])
    wanted = {(t["name"].strip(), t["trainer_class"].strip()) for t in requested}

    results = []
    with open(CSV_PATH_TRAINERS, mode="r", encoding="utf-8") as file:
        reader = csv.reader(file)
        for row in reader:
            # Grab the trainer information
            name = row[0].strip()
            trainer_class = row[1].strip()

            # If it is the requested trainer then build the team and collect their 
            # possible pokemon information
            if (name, trainer_class) in wanted:
                pokemon_ids = []
                index = 2
                while index < len(row) and row[index] != "":
                    pokemon_ids.append(row[index])
                    index += 1

                trainer = Trainer(name, trainer_class, pokemon_ids)
                trainer.build_team()

                for mon in trainer.pokemon:
                    data = mon.to_dict()
                    data["trainer_name"] = trainer.name
                    data["trainer_class"] = trainer.trainer_class
                    results.append(data)

    return jsonify({"pokemon": results})

# -------------------------------------------------------------------------------------------------

if __name__ == "__main__":
    app.run(debug=True)
