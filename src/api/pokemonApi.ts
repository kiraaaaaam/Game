export interface PokemonItem {
  id: number;
  name: string;
  spriteUrl: string;
}

export interface PokemonTypeOption {
  id: string;
  label: string;
}

export const POKEMON_TYPES: PokemonTypeOption[] = [
  { id: "fire", label: "Огонь" },
  { id: "water", label: "Вода" },
  { id: "grass", label: "Трава" },
  { id: "electric", label: "Электро" },
  { id: "dragon", label: "Дракон" },
  { id: "ghost", label: "Призрак" },
];

export const TILE_VALUES = [2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048] as const;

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
          : `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`,
    });

    if (items.length >= TILE_VALUES.length) break;
  }

  return items;
}

export async function fetchPokemonByType(
  type: string,
  signal?: AbortSignal
): Promise<PokemonItem[]> {
  const baseUrl = getApiBaseUrl();
  const response = await fetch(`${baseUrl}/type/${encodeURIComponent(type)}`, {
    signal,
  });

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
