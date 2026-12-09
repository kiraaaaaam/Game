import { create } from "zustand";
import { loadSettings, saveSettings, type Theme } from "../game/storage";

interface SettingsStore {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  hydrate: () => void;
}

function applyTheme(theme: Theme): void {
  if (typeof document !== "undefined") {
    document.documentElement.dataset.theme = theme;
  }
}

const initialTheme = loadSettings().theme;
applyTheme(initialTheme);

export const useSettingsStore = create<SettingsStore>((set) => ({
  theme: initialTheme,

  setTheme: (theme) => {
    saveSettings({ theme });
    applyTheme(theme);
    set({ theme });
  },

  toggleTheme: () =>
    set((state) => {
      const next: Theme = state.theme === "light" ? "dark" : "light";
      saveSettings({ theme: next });
      applyTheme(next);
      return { theme: next };
    }),

  hydrate: () => {
    const theme = loadSettings().theme;
    applyTheme(theme);
    set({ theme });
  },
}));
