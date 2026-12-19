export interface PokemonItem {
  id: number;
  name: string;
  spriteUrl: string;
}

export interface PokemonStat {
  name: string;
  label: string;
  value: number;
}

export interface PokemonDetails {
  id: number;
  name: string;
  spriteUrl: string;
  types: string[];
  height: number;
  weight: number;
  stats: PokemonStat[];
  abilities: string[];
}

export interface PokemonTypeOption {
  id: string;
  label: string;
}

export class PokemonNotFoundError extends Error {
  constructor(message = "Объект не найден или был удалён у партнёра") {
    super(message);
    this.name = "PokemonNotFoundError";
  }
}

export const POKEMON_TYPES: PokemonTypeOption[] = [
  { id: "fire", label: "Огонь" },
  { id: "water", label: "Вода" },
  { id: "grass", label: "Трава" },
  { id: "electric", label: "Электро" },
  { id: "dragon", label: "Дракон" },
  { id: "ghost", label: "Призрак" },
];

const POKEMON_TYPE_LABELS: Record<string, string> = Object.fromEntries(
  POKEMON_TYPES.map((t) => [t.id, t.label])
);

const STAT_LABELS: Record<string, string> = {
  hp: "Здоровье (HP)",
  attack: "Атака",
  defense: "Защита",
  "special-attack": "Спец. атака",
  "special-defense": "Спец. защита",
  speed: "Скорость",
};

export const TILE_VALUES = [2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048] as const;

export function isKnownPokemonType(type: string): boolean {
  return type in POKEMON_TYPE_LABELS;
}

export function getPokemonTypeLabel(typeId: string): string {
  return POKEMON_TYPE_LABELS[typeId] ?? formatName(typeId);
}

function getApiBaseUrl(): string {
  const baseUrl = import.meta.env.VITE_API_URL;
  if (!baseUrl || typeof baseUrl !== "string") {
    throw new Error("Не задан адрес API (VITE_API_URL)");
  }
  return baseUrl.replace(/\/+$/, "");
}

function extractPokemonId(url: string): number | null {
  const match = url.match(/\/pokemon\/(\d+)\/?$/);
  if (!match) return null;
  const id = Number(match[1]);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function formatName(raw: string): string {
  return raw
    .split("-")
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ""))
    .join(" ");
}

function defaultSpriteUrl(id: number): string {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
}

function parseTypeResponse(data: unknown): PokemonItem[] {
  if (!data || typeof data !== "object" || !("pokemon" in data)) {
    throw new Error("Неожиданный формат ответа от API партнёра");
  }

  const rawList = (data as { pokemon: unknown }).pokemon;
  if (!Array.isArray(rawList)) {
    throw new Error("Неожиданный формат списка покемонов");
  }

  const items: PokemonItem[] = [];
  const seen = new Set<number>();

  for (const entry of rawList) {
    if (!entry || typeof entry !== "object" || !("pokemon" in entry)) {
      throw new Error("Неожиданный формат элемента покемона");
    }

    const poke = (entry as { pokemon: unknown }).pokemon;
    if (!poke || typeof poke !== "object") {
      throw new Error("Неожиданный формат объекта покемона");
    }

    const { name, url, sprite } = poke as {
      name?: unknown;
      url?: unknown;
      sprite?: unknown;
    };

    if (typeof name !== "string" || typeof url !== "string") {
      throw new Error("У покемона отсутствуют обязательные поля");
    }

    const id = extractPokemonId(url);
    if (!id || seen.has(id)) continue;

    seen.add(id);
    items.push({
      id,
      name: formatName(name),
      spriteUrl:
        typeof sprite === "string" && sprite.length > 0
          ? sprite
          : defaultSpriteUrl(id),
    });

    if (items.length >= TILE_VALUES.length) break;
  }

  return items;
}

function parsePokemonDetailsResponse(data: unknown): PokemonDetails {
  if (!data || typeof data !== "object") {
    throw new Error("Неожиданный формат ответа от API партнёра");
  }

  const raw = data as {
    id?: unknown;
    name?: unknown;
    height?: unknown;
    weight?: unknown;
    sprites?: {
      front_default?: unknown;
      other?: {
        "official-artwork"?: {
          front_default?: unknown;
        };
      };
    };
    types?: unknown;
    stats?: unknown;
    abilities?: unknown;
  };

  if (
    typeof raw.id !== "number" ||
    !Number.isInteger(raw.id) ||
    raw.id <= 0 ||
    typeof raw.name !== "string" ||
    raw.name.trim().length === 0
  ) {
    throw new Error("У покемона отсутствуют обязательные поля");
  }

  const officialArtwork = raw.sprites?.other?.["official-artwork"]?.front_default;
  const frontDefault = raw.sprites?.front_default;
  const spriteUrl =
    typeof officialArtwork === "string" && officialArtwork.length > 0
      ? officialArtwork
      : typeof frontDefault === "string" && frontDefault.length > 0
        ? frontDefault
        : defaultSpriteUrl(raw.id);

  const types: string[] = [];
  if (Array.isArray(raw.types)) {
    for (const entry of raw.types) {
      const typeName = (entry as { type?: { name?: unknown } })?.type?.name;
      if (typeof typeName === "string" && typeName.length > 0) {
        types.push(typeName);
      }
    }
  }

  const stats: PokemonStat[] = [];
  if (Array.isArray(raw.stats)) {
    for (const entry of raw.stats) {
      const baseStat = (entry as { base_stat?: unknown })?.base_stat;
      const statName = (entry as { stat?: { name?: unknown } })?.stat?.name;
      if (
        typeof baseStat === "number" &&
        Number.isFinite(baseStat) &&
        typeof statName === "string" &&
        statName.length > 0
      ) {
        stats.push({
          name: statName,
          label: STAT_LABELS[statName] ?? formatName(statName),
          value: baseStat,
        });
      }
    }
  }

  const abilities: string[] = [];
  if (Array.isArray(raw.abilities)) {
    for (const entry of raw.abilities) {
      const abilityName = (entry as { ability?: { name?: unknown } })?.ability?.name;
      if (typeof abilityName === "string" && abilityName.length > 0) {
        abilities.push(formatName(abilityName));
      }
    }
  }

  return {
    id: raw.id,
    name: formatName(raw.name),
    spriteUrl,
    types,
    height:
      typeof raw.height === "number" && Number.isFinite(raw.height) && raw.height > 0
        ? raw.height
        : 0,
    weight:
      typeof raw.weight === "number" && Number.isFinite(raw.weight) && raw.weight > 0
        ? raw.weight
        : 0,
    stats,
    abilities,
  };
}

export async function fetchPokemonByType(
  type: string,
  signal?: AbortSignal
): Promise<PokemonItem[]> {
  const baseUrl = getApiBaseUrl();
  const response = await fetch(`${baseUrl}/type/${encodeURIComponent(type)}`, {
    signal,
  });

  if (response.status === 404) {
    throw new PokemonNotFoundError(`Категория «${type}» не найдена у партнёра`);
  }

  if (!response.ok) {
    throw new Error(`Ошибка сервера (${response.status})`);
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw new Error("Сервер вернул некорректный JSON");
  }

  return parseTypeResponse(json);
}

export async function fetchPokemonById(
  id: number,
  signal?: AbortSignal
): Promise<PokemonDetails> {
  const baseUrl = getApiBaseUrl();
  const response = await fetch(`${baseUrl}/pokemon/${encodeURIComponent(String(id))}`, {
    signal,
  });

  if (response.status === 404) {
    throw new PokemonNotFoundError(
      "Этот покемон не найден или был удалён у партнёра"
    );
  }

  if (!response.ok) {
    throw new Error(`Ошибка сервера (${response.status})`);
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw new Error("Сервер вернул некорректный JSON");
  }

  return parsePokemonDetailsResponse(json);
}
