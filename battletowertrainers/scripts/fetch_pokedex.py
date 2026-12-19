"""
!!! WARNING !!!
This code was used for the base idea of the tool and is no longer used but is pulled here for 
historical purposes
"""

import csv
import json
from pathlib import Path
import urllib.error
import urllib.request

OUTPUT_CSV = Path("data/Pokedex.csv")
OUTPUT_CSV.parent.mkdir(parents=True, exist_ok=True)

url = "https://pokeapi.co/api/v2/pokemon-species?limit=1025&offset=0"
req = urllib.request.Request(
    url,
    headers={"User-Agent": "pokemon_battle_tower_trainers_pastes (local script)"},
)

try:
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = json.loads(resp.read().decode("utf-8"))
except urllib.error.HTTPError as e:
    raise SystemExit(f"HTTP error {e.code} ({e.reason}) from PokéAPI") from e
except urllib.error.URLError as e:
    raise SystemExit(f"Network/SSL error reaching PokéAPI: {e.reason}") from e

rows = []
for idx, item in enumerate(data.get("results", []), start=1):
    raw_name = item["name"]
    display_name = raw_name.replace("-", " ").title()
    special_names = {
        "nidoran-f": "Nidoran♀",
        "nidoran-m": "Nidoran♂",
        "mr-mime": "Mr. Mime",
        "ho-oh": "Ho-Oh",
        "porygon2": "Porygon2",
        "porygon-z": "Porygon-Z",
        "mime-jr": "Mime Jr.",
        "type-null": "Type: Null",
        "jangmo-o": "Jangmo-o",
        "hakamo-o": "Hakamo-o",
        "kommo-o": "Kommo-o",
        "wo-chien": "Wo-Chien",
        "chien-pao": "Chien-Pao",
        "ting-lu": "Ting-Lu",
        "chi-yu": "Chi-Yu",
        "roaring-moon": "Roaring Moon",
        "iron-valiant": "Iron Valiant",
        "walking-wake": "Walking Wake",
        "iron-leaves": "Iron Leaves",
        "gouging-fire": "Gouging Fire",
        "raging-bolt": "Raging Bolt",
        "iron-boulder": "Iron Boulder",
        "iron-crown": "Iron Crown",
    }
    display_name = special_names.get(raw_name, display_name)
    rows.append({"name": display_name, "dex_number": idx})

with open(OUTPUT_CSV, mode="w", newline="", encoding="utf-8") as f:
    writer = csv.DictWriter(f, fieldnames=["name", "dex_number"])
    writer.writeheader()
    writer.writerows(rows)

print(f"Wrote {len(rows)} Pokémon to {OUTPUT_CSV}")