import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  getPokemonTypeLabel,
  isKnownPokemonType,
  POKEMON_TYPES,
  TILE_VALUES,
} from "../api/pokemonApi";
import { usePokemonCollection } from "../hooks/usePokemonCollection";
import { useGameStore } from "../store/gameStore";
import { useSettingsStore } from "../store/settingsStore";

export function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const storeSelectedType = useGameStore((s) => s.selectedType);
  const setSelectedType = useGameStore((s) => s.setSelectedType);
  const selectedMascotId = useGameStore((s) => s.selectedMascotId);
  const selectMascot = useGameStore((s) => s.selectMascot);
  const theme = useSettingsStore((s) => s.theme);

  const urlType = searchParams.get("type")?.trim().toLowerCase() || "";
  const activeType = urlType || storeSelectedType;
  const urlSearch = searchParams.get("q") ?? "";

  const [searchInput, setSearchInput] = useState(urlSearch);
  const pendingSearchRef = useRef<Set<string>>(new Set());
  const lastTypedSearchRef = useRef(urlSearch);

  useEffect(() => {
    if (pendingSearchRef.current.has(urlSearch)) {
      if (urlSearch === lastTypedSearchRef.current) {
        pendingSearchRef.current.clear();
      } else {
        pendingSearchRef.current.delete(urlSearch);
      }
      return;
    }
    pendingSearchRef.current.clear();
    lastTypedSearchRef.current = urlSearch;
    setSearchInput(urlSearch);
  }, [urlSearch]);

  const {
    pokemonList,
    status: pokemonStatus,
    isNotFound,
    errorMessage: pokemonError,
    retry: retryLoadPokemon,
    mascotMissing,
  } = usePokemonCollection(activeType);

  const filteredList = useMemo(() => {
    const query = searchInput.trim().toLowerCase();
    if (!query) return pokemonList;
    return pokemonList.filter((item) => item.name.toLowerCase().includes(query));
  }, [pokemonList, searchInput]);

  function handleSelectType(nextType: string) {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("type", nextType);
        return next;
      },
      { replace: true }
    );
  }

  function handleSearchChange(value: string) {
    lastTypedSearchRef.current = value;
    pendingSearchRef.current.add(value);
    setSearchInput(value);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) {
          next.set("q", value);
        } else {
          next.delete("q");
        }
        if (!next.get("type")) {
          next.set("type", activeType);
        }
        return next;
      },
      { replace: true }
    );
  }

  const isAppliedToBoard = storeSelectedType === activeType;
  const canApplyToBoard = isKnownPokemonType(activeType);

  return (
    <section
      className={`catalog catalog--${theme}`}
      aria-label="Коллекция плиток из PokéAPI"
    >
      <div className="catalog__head">
        <h2>Коллекция покемонов (PokéAPI)</h2>
        <p className="catalog__sub">
          Фильтруйте по стихии, открывайте карточки покемонов и делитесь
          ссылками на подборку или конкретных покемонов.
        </p>
      </div>

      <div className="catalog__filters" role="group" aria-label="Фильтр по стихии">
        {POKEMON_TYPES.map((option) => (
          <button
            key={option.id}
            type="button"
            className={`filter-btn${activeType === option.id ? " active" : ""}`}
            aria-pressed={activeType === option.id}
            onClick={() => handleSelectType(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>

      {canApplyToBoard && (
        <div className="catalog__board-apply">
          {isAppliedToBoard ? (
            <span className="catalog__applied-badge">
              Стихия «{getPokemonTypeLabel(activeType)}» используется для плиток
              2048
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setSelectedType(activeType)}
            >
              Использовать «{getPokemonTypeLabel(activeType)}» для плиток 2048
            </button>
          )}
        </div>
      )}

      <div className="catalog__search">
        <label htmlFor="pokemon-search">Поиск покемона</label>
        <input
          id="pokemon-search"
          type="search"
          value={searchInput}
          onChange={(e) => handleSearchChange(e.target.value)}
          placeholder="Например, Charmander..."
        />
      </div>

      {mascotMissing && (
        <p className="catalog__notice" role="status">
          Сохранённый талисман больше недоступен у партнёра. Прогресс игры
          сохранён — можно выбрать другого.
        </p>
      )}

      {pokemonStatus === "loading" && (
        <p className="catalog__status" role="status">
          Загрузка покемонов...
        </p>
      )}

      {pokemonStatus === "error" && isNotFound && (
        <div className="catalog__error" role="alert">
          <p>{pokemonError ?? `Категория «${activeType}» не найдена.`}</p>
          <div className="action-links">
            <Link to="/catalog?type=fire" className="btn-link">
              Открыть стихию «Огонь»
            </Link>
            <Link to="/" className="btn-link">
              Перейти к игре
            </Link>
          </div>
        </div>
      )}

      {pokemonStatus === "error" && !isNotFound && (
        <div className="catalog__error" role="alert">
          <p>Не удалось загрузить данные: {pokemonError}</p>
          <button type="button" onClick={retryLoadPokemon}>
            Повторить
          </button>
        </div>
      )}

      {pokemonStatus === "success" && filteredList.length === 0 && (
        <p className="catalog__status" role="status">
          Ничего не найдено
        </p>
      )}

      {pokemonStatus === "success" && filteredList.length > 0 && (
        <ul className="pokemon-grid">
          {filteredList.map((pokemon) => {
            const tileIndex = pokemonList.findIndex((p) => p.id === pokemon.id);
            const tileValue =
              tileIndex >= 0 && tileIndex < TILE_VALUES.length
                ? TILE_VALUES[tileIndex]
                : null;
            const isSelected = selectedMascotId === pokemon.id;

            return (
              <li
                key={pokemon.id}
                className={`pokemon-card${isSelected ? " selected" : ""}`}
              >
                <Link
                  to={`/pokemon/${pokemon.id}`}
                  className="pokemon-card__link"
                >
                  <img
                    src={pokemon.spriteUrl}
                    alt={pokemon.name}
                    width={48}
                    height={48}
                  />
                  <span className="pokemon-card__name">{pokemon.name}</span>
                  {tileValue && (
                    <span className="pokemon-card__tile">
                      Плитка {tileValue}
                    </span>
                  )}
                </Link>
                <button
                  type="button"
                  className="pokemon-card__mascot-btn"
                  aria-pressed={isSelected}
                  aria-label={
                    isSelected
                      ? `Убрать талисман ${pokemon.name}`
                      : `Выбрать талисманом ${pokemon.name}`
                  }
                  onClick={() =>
                    selectMascot(
                      isSelected ? null : pokemon.id,
                      isKnownPokemonType(activeType) ? activeType : null
                    )
                  }
                >
                  {isSelected ? "Талисман ✓" : "В талисманы"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
