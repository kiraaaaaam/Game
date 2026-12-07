import { useSettings } from "../context/SettingsContext";

export function Footer() {
  const { theme } = useSettings();

  return (
    <footer className="page__footer">
      <p>Игра сохраняется автоматически в этом браузере.</p>
      <p className="page__footer-meta">
        Оформление: {theme === "dark" ? "тёмная тема" : "светлая тема"}
      </p>
    </footer>
  );
}
