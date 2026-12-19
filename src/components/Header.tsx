import { Link, NavLink } from "react-router";
import { usePokemonCollection } from "../hooks/usePokemonCollection";
import { useSettingsStore } from "../store/settingsStore";

export function Header() {
  const theme = useSettingsStore((s) => s.theme);
  const toggleTheme = useSettingsStore((s) => s.toggleTheme);
  const { activeMascot } = usePokemonCollection();

  return (
    <header className="page__intro">
      <div className="page__intro-top">
        <h1>
          <Link to="/" className="brand-link">
            2048
          </Link>
        </h1>
        <button
          type="button"
          className="theme-btn"
          onClick={toggleTheme}
          aria-pressed={theme === "dark"}
        >
          {theme === "dark" ? "Светлая тема" : "Тёмная тема"}
        </button>
      </div>

      <nav className="main-nav" aria-label="Основная навигация">
        <NavLink
          to="/"
          end
          className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
        >
          Игра
        </NavLink>
        <NavLink
          to="/catalog"
          className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
        >
          Коллекция
        </NavLink>
      </nav>

      <p className="page__description">
        Соединяйте одинаковые числа, чтобы получить плитку 2048.
      </p>

      {activeMascot && (
        <Link
          to={`/pokemon/${activeMascot.id}`}
          className="mascot-banner"
          aria-label={`Выбранный талисман: ${activeMascot.name}`}
        >
          <img
            src={activeMascot.spriteUrl}
            alt={activeMascot.name}
            width={32}
            height={32}
          />
          <span>Талисман партии: {activeMascot.name}</span>
        </Link>
      )}
    </header>
  );
}
