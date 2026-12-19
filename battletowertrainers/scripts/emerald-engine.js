export const DEFAULT_DEX_NUMBER = 9999;
const EV_STAT_NAMES = ["HP", "Atk", "Def", "SpA", "SpD", "Spe"];

/**
 * Parses CSV text into a 2D array of strings (rows -> cells).
 * Handles RFC-4180-style quoting, escaped quotes (""), embedded newlines,
 * and CRLF (\r\n), LF (\n), or CR (\r) line endings.
**/
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (ch === ",") {
      row.push(cell);
      cell = "";
    } 
    else if (ch === "\r" && next === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      i++;
    } 
    else if (ch === "\n" || ch === "\r") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } 
    else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows;
}

export class Pokemon {
  constructor({ name, item, abilities, evs, nature, moves, dexNumber = DEFAULT_DEX_NUMBER }) {
    this.name = name;
    this.item = item;
    this.abilities = Array.isArray(abilities)
      ? abilities
      : String(abilities || "")
        .split("/")
        .map((a) => a.trim())
        .filter(Boolean);
    this.ability = this.abilities.join(" / ");
    this.level = 50;
    this.evs = evs;
    this.nature = nature;
    this.moves = moves;
    this.dexNumber = dexNumber;
  }

  /**
   * Returns proper formatting of Showdowen paste EVs by removing 0 EVs and appending proper EV 
   * annotation to the given stat
  **/
  reportEvs() {
    const splitEvs = String(this.evs || "").split("/");
    const parts = [];

    for (let i = 0; i < EV_STAT_NAMES.length; i++) {
      const val = (splitEvs[i] ?? "").trim();
      if (val && val !== "0") {
        parts.push(`${val} ${EV_STAT_NAMES[i]}`);
      }
    }
    return parts.join(" / ");
  }

  /**
   * Converts the Pokemon instance into a JS object for readability for HTML 
  **/
  toObject() {
    const evsText = this.reportEvs();
    const cleanMoves = (this.moves || []).map((m) => String(m || "").trim()).filter(Boolean);
    const movesText = cleanMoves.map((m) => `- ${m}`).join("\n");

    const buildPaste = (abilityText) =>
      [
        `${this.name} @ ${this.item}`,
        `Ability: ${abilityText}`,
        `Level: ${this.level}`,
        `EVs: ${evsText}`,
        `${this.nature} Nature`,
        movesText,
      ]
        .filter(Boolean)
        .join("\n");

    return {
      name: this.name,
      dex_number: this.dexNumber,
      item: this.item,
      abilities: this.abilities,
      ability: this.ability,
      level: this.level,
      evs: evsText,
      nature: this.nature,
      moves: cleanMoves,
      display_text: buildPaste(this.ability),
      showdown: buildPaste(this.abilities[0] || this.ability),
    };
  }
}

export class Trainer {
  constructor(name, trainerClass, pokemonIds) {
    this.name = name;
    this.trainerClass = trainerClass;
    this.pokemonIds = pokemonIds;
    this.pokemon = [];
  }

  /**
   * Returns the exact pokemon instance to thre trainer and adds them to their roster
   * Example Row: Sunkern,1,Relaxed,Lax Incense,Mega Drain,Helping Hand,Sunny Day,Light Screen,Chlorophyll,255/ 0 / 0 /255/ 0 / 0
  **/
  buildTeam(pokemonRows, dexByName) {
    this.pokemon = [];

    for (const row of pokemonRows) {
      if (!row || row.length < 11) continue;

      const species = String(row[1] ?? "").trim();
      const setId = String(row[2] ?? "").trim();
      const lookupKey = `${species} ${setId}`;

      if (!this.pokemonIds.includes(lookupKey)) continue;

      const nature = row[3];
      const item = row[4];
      const moves = [row[5], row[6], row[7], row[8]];
      const rawAbility = String(row[9] ?? "");
      const evs = row[10];

      const dexNumber = dexByName.get(species.toLowerCase()) ?? DEFAULT_DEX_NUMBER;
      const abilities = rawAbility
        .split("/")
        .map((a) => a.trim())
        .filter(Boolean);

      this.pokemon.push(
        new Pokemon({
          name: species,
          item,
          abilities,
          evs,
          nature,
          moves,
          dexNumber,
        })
      );
    }
  }
}

export class EmeraldDatabase {
  constructor(trainerRows, pokemonRows, dexByName) {
    this.trainerRows = trainerRows;
    this.pokemonRows = pokemonRows;
    this.dexByName = dexByName;
  }

  /**
   * Grabs all the information from each data set and parses them 
  **/
  static async load({
    trainersUrl = "./data/Emerald-Trainers.csv",
    pokemonUrl = "./data/Emerald-Pokemon.csv",
    pokedexUrl = "./data/Pokedex.csv",
  } = {}) {
    const [trainerRes, pokemonRes, dexRes] = await Promise.all([
      fetch(trainersUrl),
      fetch(pokemonUrl),
      fetch(pokedexUrl),
    ]);

    if (!trainerRes.ok || !pokemonRes.ok) {
      throw new Error(
        `CSV fetch failed (trainers: ${trainerRes.status} ${trainerRes.url}, pokemon: ${pokemonRes.status} ${pokemonRes.url})`
      );
    }

    const trainerRows = parseCsv(await trainerRes.text());
    const pokemonRows = parseCsv(await pokemonRes.text());

    const dexByName = new Map();
    if (dexRes.ok) {
      const dexRows = parseCsv(await dexRes.text());
      const startIndex =
        dexRows[0] && String(dexRows[0][0]).trim().toLowerCase() === "name" ? 1 : 0;

      for (let i = startIndex; i < dexRows.length; i++) {
        const [rawName, rawDex] = dexRows[i];
        const name = String(rawName ?? "").trim().toLowerCase();
        const dex = Number.parseInt(String(rawDex ?? "").trim(), 10);
        if (name && Number.isFinite(dex)) {
          dexByName.set(name, dex);
        }
      }
    }

    return new EmeraldDatabase(trainerRows, pokemonRows, dexByName);
  }

  /**
   * Grabs all unique names in a class and organizes them by name for dropdown population
  **/
  getTrainersByClass() {
    const grouped = new Map();

    for (const row of this.trainerRows) {
      if (!row || row.length < 2) continue;
      const name = String(row[0] ?? "").trim();
      const trainerClass = String(row[1] ?? "").trim();
      if (!name || !trainerClass) continue;

      if (!grouped.has(trainerClass)) {
        grouped.set(trainerClass, new Set());
      }
      grouped.get(trainerClass).add(name);
    }

    const sortedClasses = [...grouped.keys()].sort((a, b) =>
      a.localeCompare(b, undefined, { sensitivity: "base" })
    );

    const byClass = {};
    for (const trainerClass of sortedClasses) {
      byClass[trainerClass] = [...grouped.get(trainerClass)];
    }
    return byClass;
  }

  /**
   * Given the trainer requested creates the information to display
  **/
  getTeams(requestedTrainers) {
    const wanted = new Set(
      (requestedTrainers || []).map(
        (t) => `${String(t.name ?? "").trim()}|||${String(t.trainer_class ?? "").trim()}`
      )
    );

    const results = [];

    for (const row of this.trainerRows) {
      if (!row || row.length < 3) continue;
      const name = String(row[0] ?? "").trim();
      const trainerClass = String(row[1] ?? "").trim();

      if (!wanted.has(`${name}|||${trainerClass}`)) continue;

      const pokemonIds = [];
      let index = 2;
      while (index < row.length && String(row[index] ?? "").trim() !== "") {
        pokemonIds.push(String(row[index]).trim());
        index++;
      }

      const trainer = new Trainer(name, trainerClass, pokemonIds);
      trainer.buildTeam(this.pokemonRows, this.dexByName);

      for (const mon of trainer.pokemon) {
        results.push({
          ...mon.toObject(),
          trainer_name: trainer.name,
          trainer_class: trainer.trainerClass,
        });
      }
    }

    return results;
  }
}