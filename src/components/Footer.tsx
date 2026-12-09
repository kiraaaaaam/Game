import { useSettingsStore } from "../store/settingsStore";

export function Footer() {
  const theme = useSettingsStore((s) => s.theme);

  return (
    <footer className="page__footer">
      <p>Игра сохраняется автоматически в этом браузере.</p>
      <p className="page__footer-meta">
        Оформление: {theme === "dark" ? "тёмная тема" : "светлая тема"}
      </p>
    </footer>
  );
}
