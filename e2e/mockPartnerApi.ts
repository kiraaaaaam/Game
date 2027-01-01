import type { BrowserContext } from "@playwright/test";

interface MockPokemonEntry {
  name: string;
  id: number;
}

interface IndexedPokemon extends MockPokemonEntry {
  types: string[];
}

const MOCK_TYPES: Record<string, MockPokemonEntry[]> = {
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

const MOCK_BY_ID = new Map<number, IndexedPokemon>();
for (const [typeName, list] of Object.entries(MOCK_TYPES)) {
  for (const item of list) {
    const existing = MOCK_BY_ID.get(item.id);
    if (!existing) {
      MOCK_BY_ID.set(item.id, { ...item, types: [typeName] });
    } else if (!existing.types.includes(typeName)) {
      existing.types.push(typeName);
    }
  }
}

const FEATURED_DETAILS: Record<
  number,
  {
    height: number;
    weight: number;
    hp: number;
    attack: number;
    defense: number;
    speed: number;
    abilities: string[];
  }
> = {
  1: {
    height: 7,
    weight: 69,
    hp: 45,
    attack: 49,
    defense: 49,
    speed: 45,
    abilities: ["overgrow"],
  },
  4: {
    height: 6,
    weight: 85,
    hp: 39,
    attack: 52,
    defense: 43,
    speed: 65,
    abilities: ["blaze"],
  },
  7: {
    height: 5,
    weight: 90,
    hp: 44,
    attack: 48,
    defense: 65,
    speed: 43,
    abilities: ["torrent"],
  },
  25: {
    height: 4,
    weight: 60,
    hp: 35,
    attack: 55,
    defense: 40,
    speed: 90,
    abilities: ["static", "lightning-rod"],
  },
};

function makeSpriteDataUri(name: string): string {
  const letter = (name[0] || "?").toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" rx="12" fill="#e6dccf"/><text x="32" y="42" text-anchor="middle" font-size="28" font-family="sans-serif" fill="#594b3d">${letter}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function buildPokemonDetail(entry: IndexedPokemon) {
  const featured = FEATURED_DETAILS[entry.id];
  return {
    id: entry.id,
    name: entry.name,
    height: featured?.height ?? 5 + (entry.id % 18),
    weight: featured?.weight ?? 40 + ((entry.id * 13) % 400),
    sprites: {
      front_default: makeSpriteDataUri(entry.name),
    },
    types: entry.types.map((t, idx) => ({
      slot: idx + 1,
      type: {
        name: t,
        url: `https://pokeapi.co/api/v2/type/${t}/`,
      },
    })),
    stats: [
      { base_stat: featured?.hp ?? 50, stat: { name: "hp" } },
      { base_stat: featured?.attack ?? 55, stat: { name: "attack" } },
      { base_stat: featured?.defense ?? 45, stat: { name: "defense" } },
      { base_stat: featured?.speed ?? 60, stat: { name: "speed" } },
    ],
    abilities: (featured?.abilities ?? ["keen-eye"]).map((ability) => ({
      ability: { name: ability },
    })),
  };
}

export async function setupMockPartnerApi(context: BrowserContext): Promise<void> {
  await context.route("**/api/v2/**", async (route) => {
    const url = new URL(route.request().url());

    const pokemonMatch = url.pathname.match(/\/api\/v2\/pokemon\/(\d+)\/?$/i);
    if (pokemonMatch) {
      const id = Number(pokemonMatch[1]);
      const entry = MOCK_BY_ID.get(id);
      if (!entry) {
        await route.fulfill({
          status: 404,
          contentType: "application/json; charset=utf-8",
          body: JSON.stringify({ error: `Pokemon not found: ${id}` }),
        });
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: "application/json; charset=utf-8",
        body: JSON.stringify(buildPokemonDetail(entry)),
      });
      return;
    }

    const typeMatch = url.pathname.match(/\/api\/v2\/type\/([a-z0-9-]+)\/?$/i);
    if (typeMatch) {
      const typeName = typeMatch[1].toLowerCase();
      const list = MOCK_TYPES[typeName];
      if (!list) {
        await route.fulfill({
          status: 404,
          contentType: "application/json; charset=utf-8",
          body: JSON.stringify({ error: `Unknown type: ${typeName}` }),
        });
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: "application/json; charset=utf-8",
        body: JSON.stringify({
          name: typeName,
          pokemon: list.map((item, idx) => ({
            slot: idx + 1,
            pokemon: {
              name: item.name,
              url: `https://pokeapi.co/api/v2/pokemon/${item.id}/`,
              sprite: makeSpriteDataUri(item.name),
            },
          })),
        }),
      });
      return;
    }

    await route.fulfill({
      status: 404,
      contentType: "application/json; charset=utf-8",
      body: JSON.stringify({ error: "Not found" }),
    });
  });
}
