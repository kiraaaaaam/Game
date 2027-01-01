import { useEffect } from "react";
import { usePokemonCollection } from "../hooks/usePokemonCollection";
import type { Direction } from "../game/logic";
import { useGameStore } from "../store/gameStore";
import { useSettingsStore } from "../store/settingsStore";

const KEY_TO_DIRECTION: Record<string, Direction> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

export function GameBoard() {
  const gameState = useGameStore((s) => s.gameState);
  const playMove = useGameStore((s) => s.playMove);
  const startNewGame = useGameStore((s) => s.startNewGame);
  const continueGame = useGameStore((s) => s.continueGame);
  const theme = useSettingsStore((s) => s.theme);
  const { tilePokemonMap } = usePokemonCollection();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        return;
      }

      const direction = KEY_TO_DIRECTION[event.key];
      if (!direction) return;

      event.preventDefault();
      playMove(direction);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [playMove]);

  const flatBoard = gameState.board.flat();

  return (
    <section className={`game game--${theme}`} aria-label="Игровое поле 2048">
      <div className="top">
        <p>Соберите плитку 2048</p>

        <div className="scores">
          <div className="score-box">
            <span className="score-label">Очки</span>
            <output aria-label="Очки">{gameState.score}</output>
          </div>
          <div className="score-box">
            <span className="score-label">Рекорд</span>
            <output aria-label="Рекорд">{gameState.bestScore}</output>
          </div>
        </div>

        <button type="button" onClick={startNewGame}>
          Новая игра
        </button>
      </div>

      <div className="board-wrap">
        <div className="board" role="grid" aria-label="Сетка 4 на 4">
          {flatBoard.map((value, idx) => {
            const pokemon = value > 0 ? tilePokemonMap.get(value) : undefined;
            return (
              <div
                key={idx}
                className={`cell${value >= 1024 ? " large" : ""}`}
                role="gridcell"
                data-value={value}
                title={pokemon ? `${value} — ${pokemon.name}` : value ? String(value) : ""}
              >
                {value > 0 && (
                  <>
                    {pokemon && (
                      <img
                        className="cell__sprite"
                        src={pokemon.spriteUrl}
                        alt=""
                        aria-hidden="true"
                      />
                    )}
                    <span className="cell__num">{value}</span>
                  </>
                )}
              </div>
            );
          })}
        </div>

        {gameState.status !== "playing" && (
          <div className="overlay" role="dialog" aria-modal="false">
            <div>
              <h2>
                {gameState.status === "won" ? "Вы победили!" : "Ходов больше нет"}
              </h2>
              <p>
                {gameState.status === "won"
                  ? "Вы собрали 2048. Можно продолжить играть."
                  : "Начните новую партию и попробуйте ещё раз."}
              </p>
              <button
                type="button"
                onClick={gameState.status === "won" ? continueGame : startNewGame}
              >
                {gameState.status === "won" ? "Продолжить" : "Сыграть ещё"}
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="help">Управление: клавиши со стрелками на клавиатуре.</p>
    </section>
  );
}
