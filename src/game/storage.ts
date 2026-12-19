import { type GameState, isValidState } from "./logic";

export const GAME_STORAGE_KEY = "simple-2048-save-v1";
export const PARTNER_REF_STORAGE_KEY = "simple-2048-partner-ref-v1";
export const SETTINGS_STORAGE_KEY = "simple-2048-settings-v1";

export type Theme = "light" | "dark";

export interface SavedPartnerRef {
  selectedType: string;
  selectedMascotId: number | null;
  selectedMascotType: string | null;
}

export interface PlayerSettings {
  theme: Theme;
}

export function loadGame(): GameState | null {
  try {
    const raw = localStorage.getItem(GAME_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isValidState(parsed)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveGame(state: GameState): void {
  try {
    localStorage.setItem(GAME_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors (e.g. private mode / quota)
  }
}

export function loadPartnerRef(): SavedPartnerRef {
  const fallback: SavedPartnerRef = {
    selectedType: "fire",
    selectedMascotId: null,
    selectedMascotType: null,
  };

  try {
    const raw = localStorage.getItem(PARTNER_REF_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return fallback;

    const obj = parsed as Partial<SavedPartnerRef>;
    const selectedType =
      typeof obj.selectedType === "string" && obj.selectedType.trim().length > 0
        ? obj.selectedType
        : fallback.selectedType;

    const selectedMascotId =
      typeof obj.selectedMascotId === "number" &&
      Number.isInteger(obj.selectedMascotId) &&
      obj.selectedMascotId > 0
        ? obj.selectedMascotId
        : null;

    const hasMascotTypeField = "selectedMascotType" in obj;
    const selectedMascotType =
      selectedMascotId === null
        ? null
        : hasMascotTypeField
          ? typeof obj.selectedMascotType === "string" &&
            obj.selectedMascotType.trim().length > 0
            ? obj.selectedMascotType
            : null
          : selectedType;

    return { selectedType, selectedMascotId, selectedMascotType };
  } catch {
    return fallback;
  }
}

export function savePartnerRef(ref: SavedPartnerRef): void {
  try {
    localStorage.setItem(PARTNER_REF_STORAGE_KEY, JSON.stringify(ref));
  } catch {
    // ignore storage errors
  }
}

export function loadSettings(): PlayerSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { theme: "light" };
    const parsed: unknown = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === "object" &&
      "theme" in parsed &&
      (parsed.theme === "light" || parsed.theme === "dark")
    ) {
      return { theme: parsed.theme };
    }
    return { theme: "light" };
  } catch {
    return { theme: "light" };
  }
}

export function saveSettings(settings: PlayerSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}
