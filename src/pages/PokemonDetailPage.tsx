import { Link, useParams } from "react-router";
import { getPokemonTypeLabel, isKnownPokemonType } from "../api/pokemonApi";
import { usePokemonDetail } from "../hooks/usePokemonDetail";
import { useGameStore } from "../store/gameStore";
import { useSettingsStore } from "../store/settingsStore";

function parsePokemonId(raw: string | undefined): number | null {
  if (!raw || !/^\d+$/.test(raw)) return null;
  const num = Number(raw);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

export function PokemonDetailPage() {
  const { id } = useParams();
  const numericId = parsePokemonId(id);
  const { pokemon, status, errorMessage, retry } = usePokemonDetail(numericId);

  const selectedMascotId = useGameStore((s) => s.selectedMascotId);
  const selectMascot = useGameStore((s) => s.selectMascot);
  const theme = useSettingsStore((s) => s.theme);

  if (status === "loading") {
    return (
      <section className={`detail detail--${theme}`} aria-label="Карточка покемона">
        <p className="catalog__status" role="status">
          Загрузка покемона...
        </p>
      </section>
    );
  }

  if (status === "not_found") {
    return (
      <section className={`detail detail--${theme}`} aria-label="Покемон не найден">
        <h2>Покемон не найден</h2>
        <p className="detail__message" role="alert">
          Этот покемон не найден или был удалён у партнёра. Возможно, ссылка
          устарела.
        </p>
        <div className="action-links">
          <Link to="/catalog" className="btn-link">
            Открыть коллекцию
          </Link>
          <Link to="/" className="btn-link">
            Перейти к игре 2048
          </Link>
        </div>
      </section>
    );
  }

  if (status === "error" || !pokemon) {
    return (
      <section className={`detail detail--${theme}`} aria-label="Ошибка загрузки">
        <h2>Не удалось загрузить покемона</h2>
        <div className="catalog__error" role="alert">
          <p>Не удалось загрузить данные: {errorMessage}</p>
          <button type="button" onClick={retry}>
            Повторить
          </button>
        </div>
        <div className="action-links">
          <Link to="/catalog" className="btn-link">
            Открыть коллекцию
          </Link>
          <Link to="/" className="btn-link">
            Перейти к игре 2048
          </Link>
        </div>
      </section>
    );
  }

  const primaryKnownType = pokemon.types.find(isKnownPokemonType) ?? null;
  const catalogHref = primaryKnownType
    ? `/catalog?type=${encodeURIComponent(primaryKnownType)}`
    : "/catalog";
  const isSelectedMascot = selectedMascotId === pokemon.id;

  return (
    <article className={`detail detail--${theme}`} aria-label={pokemon.name}>
      <div className="detail__top-links">
        <Link to={catalogHref} className="inline-link">
          ← К коллекции
        </Link>
        <span className="detail__id">#{pokemon.id}</span>
      </div>

      <div className="detail__hero">
        <img
          src={pokemon.spriteUrl}
          alt={pokemon.name}
          width={112}
          height={112}
          className="detail__sprite"
        />
        <div className="detail__title-block">
          <h2>{pokemon.name}</h2>
          {pokemon.types.length > 0 && (
            <div className="detail__types" aria-label="Стихии покемона">
              {pokemon.types.map((typeId) =>
                isKnownPokemonType(typeId) ? (
                  <Link
                    key={typeId}
                    to={`/catalog?type=${encodeURIComponent(typeId)}`}
                    className="type-badge type-badge--link"
                  >
                    {getPokemonTypeLabel(typeId)}
                  </Link>
                ) : (
                  <span key={typeId} className="type-badge">
                    {getPokemonTypeLabel(typeId)}
                  </span>
                )
              )}
            </div>
          )}
        </div>
      </div>

      <dl className="detail__meta">
        {pokemon.height > 0 && (
          <div>
            <dt>Рост</dt>
            <dd>{(pokemon.height / 10).toFixed(1)} м</dd>
          </div>
        )}
        {pokemon.weight > 0 && (
          <div>
            <dt>Вес</dt>
            <dd>{(pokemon.weight / 10).toFixed(1)} кг</dd>
          </div>
        )}
        {pokemon.abilities.length > 0 && (
          <div>
            <dt>Способности</dt>
            <dd>{pokemon.abilities.join(", ")}</dd>
          </div>
        )}
      </dl>

      {pokemon.stats.length > 0 && (
        <div className="detail__stats">
          <h3>Характеристики</h3>
          <ul>
            {pokemon.stats.map((stat) => (
              <li key={stat.name}>
                <span>{stat.label}</span>
                <strong>{stat.value}</strong>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="action-links">
        <button
          type="button"
          className={isSelectedMascot ? "filter-btn active" : undefined}
          aria-pressed={isSelectedMascot}
          onClick={() =>
            selectMascot(isSelectedMascot ? null : pokemon.id, primaryKnownType)
          }
        >
          {isSelectedMascot
            ? "Убрать из талисманов"
            : "Выбрать талисманом партии"}
        </button>
        <Link to="/" className="btn-link">
          Перейти к игре 2048
        </Link>
      </div>
    </article>
  );
}
