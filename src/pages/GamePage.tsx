import { Link } from "react-router";
import { getPokemonTypeLabel } from "../api/pokemonApi";
import { GameBoard } from "../components/GameBoard";
import { TaskPanel } from "../components/TaskPanel";
import { usePokemonCollection } from "../hooks/usePokemonCollection";
import { useGameStore } from "../store/gameStore";

export function GamePage() {
  const selectedType = useGameStore((s) => s.selectedType);
  const { mascotMissing } = usePokemonCollection();

  return (
    <>
      {mascotMissing && (
        <p className="catalog__notice" role="status">
          Сохранённый талисман больше недоступен у партнёра. Прогресс игры
          сохранён — можно{" "}
          <Link to="/catalog" className="inline-link">
            выбрать другого в коллекции
          </Link>
          .
        </p>
      )}

      <GameBoard />

      <div className="game-theme-bar">
        <span>
          Стихия плиток: <strong>{getPokemonTypeLabel(selectedType)}</strong>
        </span>
        <Link to={`/catalog?type=${encodeURIComponent(selectedType)}`} className="btn-link">
          Открыть в коллекции
        </Link>
      </div>

      <TaskPanel />
    </>
  );
}
