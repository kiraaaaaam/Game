import { useMemo, useState } from "react";
import { POKEMON_TYPES, TILE_VALUES } from "../api/pokemonApi";
import { usePokemonCollection } from "../hooks/usePokemonCollection";
import { useGameStore } from "../store/gameStore";
import { useSettingsStore } from "../store/settingsStore";

export function PokemonPanel() {
  const selectedType = useGameStore((s) => s.selectedType);
  const setSelectedType = useGameStore((s) => s.setSelectedType);
  const selectedMascotId = useGameStore((s) => s.selectedMascotId);
  const selectMascot = useGameStore((s) => s.selectMascot);
  const theme = useSettingsStore((s) => s.theme);

  const {
    pokemonList,
    status: pokemonStatus,
    errorMessage: pokemonError,
    retry: retryLoadPokemon,
    mascotMissing,
  } = usePokemonCollection();

  const [search, setSearch] = useState("");

  const filteredList = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return pokemonList;
    return pokemonList.filter((item) => item.name.toLowerCase().includes(query));
  }, [pokemonList, search]);

  return (
    <section
      className={`catalog catalog--${theme}`}
      aria-label="Коллекция плиток из PokéAPI"
    >
      <div className="catalog__head">
        <h2>Набор плиток (PokéAPI)</h2>
        <p className="catalog__sub">
          Выберите стихию для оформления плиток и талисман партии.
        </p>
      </div>

      <div className="catalog__filters" role="group" aria-label="Фильтр по стихии">
        {POKEMON_TYPES.map((option) => (
          <button
            key={option.id}
            type="button"
            className={`filter-btn${selectedType === option.id ? " active" : ""}`}
            aria-pressed={selectedType === option.id}
            onClick={() => setSelectedType(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div className="catalog__search">
        <label htmlFor="pokemon-search">Поиск покемона</label>
        <input
          id="pokemon-search"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Например, Charmander..."
        />
      </div>

      {mascotMissing && (
        <p className="catalog__notice" role="status">
          Сохранённый талисман больше недоступен у партнёра. Прогресс игры сохранён — можно выбрать другого.
        </p>
      )}

      {pokemonStatus === "loading" && (
        <p className="catalog__status" role="status">
          Загрузка покемонов...
        </p>
      )}

      {pokemonStatus === "error" && (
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
              <li key={pokemon.id}>
                <button
                  type="button"
                  className={`pokemon-card${isSelected ? " selected" : ""}`}
                  aria-pressed={isSelected}
                  onClick={() => selectMascot(isSelected ? null : pokemon.id)}
                >
                  <img
                    src={pokemon.spriteUrl}
                    alt={pokemon.name}
                    width={48}
                    height={48}
                  />
                  <span className="pokemon-card__name">{pokemon.name}</span>
                  {tileValue && (
                    <span className="pokemon-card__tile">Плитка {tileValue}</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
