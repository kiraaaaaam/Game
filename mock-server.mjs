import http from "node:http";

const args = process.argv.slice(2);

function getArgValue(prefix) {
  const found = args.find((a) => a.startsWith(prefix));
  return found ? found.slice(prefix.length) : undefined;
}

const PORT = Number(getArgValue("--port=") ?? process.env.MOCK_PORT ?? 3001);
const DELAY_MS = Number(getArgValue("--delay=") ?? process.env.MOCK_DELAY ?? 0);
const FORCE_ERROR =
  args.includes("--error") ||
  process.env.MOCK_ERROR === "1" ||
  process.env.MOCK_ERROR === "true";
const FORCE_EMPTY =
  args.includes("--empty") ||
  process.env.MOCK_EMPTY === "1" ||
  process.env.MOCK_EMPTY === "true";
const FORCE_INVALID =
  args.includes("--invalid") ||
  process.env.MOCK_INVALID === "1" ||
  process.env.MOCK_INVALID === "true";

const MOCK_TYPES = {
  fire: [
    { name: "charmander", id: 4 },
    { name: "charmeleon", id: 5 },
    { name: "charizard", id: 6 },
    { name: "vulpix", id: 37 },
    { name: "ninetales", id: 38 },
    { name: "growlithe", id: 58 },
    { name: "arcanine", id: 59 },
    { name: "ponyta", id: 77 },
    { name: "rapidash", id: 78 },
    { name: "magmar", id: 126 },
    { name: "flareon", id: 136 },
  ],
  water: [
    { name: "squirtle", id: 7 },
    { name: "wartortle", id: 8 },
    { name: "blastoise", id: 9 },
    { name: "psyduck", id: 54 },
    { name: "golduck", id: 55 },
    { name: "poliwag", id: 60 },
    { name: "tentacool", id: 72 },
    { name: "slowpoke", id: 79 },
    { name: "seel", id: 86 },
    { name: "staryu", id: 120 },
    { name: "vaporeon", id: 134 },
  ],
  grass: [
    { name: "bulbasaur", id: 1 },
    { name: "ivysaur", id: 2 },
    { name: "venusaur", id: 3 },
    { name: "oddish", id: 43 },
    { name: "gloom", id: 44 },
    { name: "vileplume", id: 45 },
    { name: "bellsprout", id: 69 },
    { name: "weepinbell", id: 70 },
    { name: "exeggcute", id: 102 },
    { name: "tangela", id: 114 },
    { name: "chikorita", id: 152 },
  ],
  electric: [
    { name: "pikachu", id: 25 },
    { name: "raichu", id: 26 },
    { name: "magnemite", id: 81 },
    { name: "magneton", id: 82 },
    { name: "voltorb", id: 100 },
    { name: "electrode", id: 101 },
    { name: "electabuzz", id: 125 },
    { name: "jolteon", id: 135 },
    { name: "zapdos", id: 145 },
    { name: "mareep", id: 179 },
    { name: "ampharos", id: 181 },
  ],
  dragon: [
    { name: "dratini", id: 147 },
    { name: "dragonair", id: 148 },
    { name: "dragonite", id: 149 },
    { name: "kingdra", id: 230 },
    { name: "vibrava", id: 329 },
    { name: "flygon", id: 330 },
    { name: "altaria", id: 334 },
    { name: "bagon", id: 371 },
    { name: "shelgon", id: 372 },
    { name: "salamence", id: 373 },
    { name: "rayquaza", id: 384 },
  ],
  ghost: [
    { name: "gastly", id: 92 },
    { name: "haunter", id: 93 },
    { name: "gengar", id: 94 },
    { name: "misdreavus", id: 200 },
    { name: "shedinja", id: 292 },
    { name: "sableye", id: 302 },
    { name: "shuppet", id: 353 },
    { name: "banette", id: 354 },
    { name: "duskull", id: 355 },
    { name: "dusclops", id: 356 },
    { name: "drifloon", id: 425 },
  ],
};

const MOCK_BY_ID = new Map();
for (const [typeName, list] of Object.entries(MOCK_TYPES)) {
  list.forEach((item, idx) => {
    if (!MOCK_BY_ID.has(item.id)) {
      MOCK_BY_ID.set(item.id, {
        ...item,
        types: [typeName],
        tileIndex: idx,
      });
    } else {
      const existing = MOCK_BY_ID.get(item.id);
      if (!existing.types.includes(typeName)) {
        existing.types.push(typeName);
      }
    }
  });
}

const FEATURED_DETAILS = {
  1: { height: 7, weight: 69, hp: 45, attack: 49, defense: 49, speed: 45, abilities: ["overgrow"] },
  4: { height: 6, weight: 85, hp: 39, attack: 52, defense: 43, speed: 65, abilities: ["blaze"] },
  7: { height: 5, weight: 90, hp: 44, attack: 48, defense: 65, speed: 43, abilities: ["torrent"] },
  25: { height: 4, weight: 60, hp: 35, attack: 55, defense: 40, speed: 90, abilities: ["static", "lightning-rod"] },
  92: { height: 13, weight: 1, hp: 30, attack: 35, defense: 30, speed: 80, abilities: ["levitate"] },
  147: { height: 18, weight: 33, hp: 41, attack: 64, defense: 45, speed: 50, abilities: ["shed-skin"] },
};

const TYPE_DEFAULT_ABILITY = {
  fire: "blaze",
  water: "torrent",
  grass: "overgrow",
  electric: "static",
  dragon: "shed-skin",
  ghost: "levitate",
};

function buildMockPokemonDetail(entry) {
  const featured = FEATURED_DETAILS[entry.id];
  const primaryType = entry.types[0];
  const height = featured ? featured.height : 5 + (entry.id % 18);
  const weight = featured ? featured.weight : 40 + ((entry.id * 13) % 400);
  const hp = featured ? featured.hp : 40 + ((entry.id * 7) % 60);
  const attack = featured ? featured.attack : 45 + ((entry.id * 11) % 65);
  const defense = featured ? featured.defense : 40 + ((entry.id * 5) % 60);
  const speed = featured ? featured.speed : 35 + ((entry.id * 17) % 75);
  const abilities = featured
    ? featured.abilities
    : [TYPE_DEFAULT_ABILITY[primaryType] || "keen-eye"];

  return {
    id: entry.id,
    name: entry.name,
    height,
    weight,
    sprites: {
      front_default: makeSpriteDataUri(entry.name),
    },
    types: entry.types.map((t, idx) => ({
      slot: idx + 1,
      type: {
        name: t,
        url: `http://localhost:${PORT}/api/v2/type/${t}/`,
      },
    })),
    stats: [
      { base_stat: hp, stat: { name: "hp" } },
      { base_stat: attack, stat: { name: "attack" } },
      { base_stat: defense, stat: { name: "defense" } },
      { base_stat: speed, stat: { name: "speed" } },
    ],
    abilities: abilities.map((a) => ({
      ability: { name: a },
    })),
  };
}

function makeSpriteDataUri(name) {
  const letter = (name[0] || "?").toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" rx="12" fill="#e6dccf"/><text x="32" y="42" text-anchor="middle" font-size="28" font-family="sans-serif" fill="#594b3d">${letter}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function respond(res, statusCode, body, isJson = true) {
  res.writeHead(statusCode, {
    "Content-Type": isJson ? "application/json; charset=utf-8" : "text/plain; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
  });
  res.end(isJson ? JSON.stringify(body) : body);
}

const server = http.createServer((req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
    });
    res.end();
    return;
  }

  const url = new URL(req.url || "/", `http://localhost:${PORT}`);
  const queryDelay = Number(url.searchParams.get("delay"));
  const effectiveDelay = Number.isFinite(queryDelay) && queryDelay > 0 ? queryDelay : DELAY_MS;
  const effectiveError = FORCE_ERROR || url.searchParams.get("error") === "1";
  const effectiveEmpty = FORCE_EMPTY || url.searchParams.get("empty") === "1";
  const effectiveInvalid = FORCE_INVALID || url.searchParams.get("invalid") === "1";

  setTimeout(() => {
    if (effectiveError) {
      respond(res, 500, { error: "Mock server error" });
      return;
    }

    if (effectiveInvalid) {
      respond(res, 200, { unexpected: true });
      return;
    }

    const pokemonMatch = url.pathname.match(/^\/api\/v2\/pokemon\/(\d+)\/?$/i);
    if (pokemonMatch) {
      const id = Number(pokemonMatch[1]);
      const entry = effectiveEmpty ? null : MOCK_BY_ID.get(id);
      if (!entry) {
        respond(res, 404, { error: `Pokemon not found: ${id}` });
        return;
      }
      respond(res, 200, buildMockPokemonDetail(entry));
      return;
    }

    const match = url.pathname.match(/^\/api\/v2\/type\/([a-z0-9-]+)\/?$/i);
    if (!match) {
      respond(res, 404, { error: "Not found" });
      return;
    }

    const typeName = match[1].toLowerCase();
    const list = MOCK_TYPES[typeName];
    if (!list) {
      respond(res, 404, { error: `Unknown type: ${typeName}` });
      return;
    }

    const pokemon = effectiveEmpty
      ? []
      : list.map((item, idx) => ({
          slot: idx + 1,
          pokemon: {
            name: item.name,
            url: `http://localhost:${PORT}/api/v2/pokemon/${item.id}/`,
            sprite: makeSpriteDataUri(item.name),
          },
        }));

    respond(res, 200, {
      name: typeName,
      pokemon,
    });
  }, effectiveDelay);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(
    `[mock-api] Listening on http://127.0.0.1:${PORT}/api/v2 (delay=${DELAY_MS}ms, error=${FORCE_ERROR}, empty=${FORCE_EMPTY}, invalid=${FORCE_INVALID})`
  );
});
