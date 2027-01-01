import { Link } from "react-router";
import { useSettingsStore } from "../store/settingsStore";

export function NotFoundPage() {
  const theme = useSettingsStore((s) => s.theme);

  return (
    <section className={`detail detail--${theme}`} aria-label="Страница не найдена">
      <h2>Страница не найдена (404)</h2>
      <p className="detail__message">
        Такой страницы в приложении нет. Проверьте адрес или перейдите в один из
        рабочих разделов.
      </p>
      <div className="action-links">
        <Link to="/" className="btn-link">
          Перейти к игре 2048
        </Link>
        <Link to="/catalog" className="btn-link">
          Открыть коллекцию покемонов
        </Link>
      </div>
    </section>
  );
}
