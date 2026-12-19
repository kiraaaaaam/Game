import { usePokemonCollection } from "../hooks/usePokemonCollection";
import { useSettingsStore } from "../store/settingsStore";

export function Header() {
  const theme = useSettingsStore((s) => s.theme);
  const toggleTheme = useSettingsStore((s) => s.toggleTheme);
  const { activeMascot } = usePokemonCollection();

  return (
    <header className="page__intro">
      <div className="page__intro-top">
        <h1>2048</h1>
        <button
          type="button"
          className="theme-btn"
          onClick={toggleTheme}
          aria-pressed={theme === "dark"}
        >
          {theme === "dark" ? "Светлая тема" : "Тёмная тема"}
        </button>
      </div>

      <p className="page__description">
        Соединяйте одинаковые числа, чтобы получить плитку 2048.
      </p>

      {activeMascot && (
        <div className="mascot-banner" aria-label="Выбранный талисман">
          <img src={activeMascot.spriteUrl} alt={activeMascot.name} width={32} height={32} />
          <span>Талисман партии: {activeMascot.name}</span>
        </div>
      )}
    </header>
  );
}
