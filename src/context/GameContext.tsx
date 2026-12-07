import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  fetchPokemonByType,
  TILE_VALUES,
  type PokemonItem,
} from "../api/pokemonApi";
import {
  addTask as addTaskRule,
  continueAfterWin,
  makeDeterministicRng,
  move,
  newGame,
  removeTask as removeTaskRule,
  setTaskDraft as setTaskDraftRule,
  type Direction,
  type GameState,
} from "../game/logic";
import {
  loadGame,
  loadPartnerRef,
  saveGame,
  savePartnerRef,
} from "../game/storage";

export type LoadStatus = "loading" | "success" | "error";

interface GameContextValue {
  gameState: GameState;
  playMove: (direction: Direction) => void;
  startNewGame: () => void;
  continueGame: () => void;
  updateTaskDraft: (value: string) => void;
  addTask: () => void;
  removeTask: (id: string) => void;

  selectedType: string;
  setSelectedType: (type: string) => void;
  pokemonList: PokemonItem[];
  pokemonStatus: LoadStatus;
  pokemonError: string | null;
  retryLoadPokemon: () => void;

  selectedMascotId: number | null;
  selectMascot: (id: number | null) => void;
  activeMascot: PokemonItem | null;
  mascotMissing: boolean;

  tilePokemonMap: Map<number, PokemonItem>;
}

const GameContext = createContext<GameContextValue | null>(null);

function rollRandoms(count: number): number[] {
  return Array.from({ length: count }, () => Math.random());
}

export function GameProvider({ children }: { children: ReactNode }) {
  const [gameState, setGameState] = useState<GameState>(() => {
    const saved = loadGame();
    if (saved) return saved;
    return newGame(0, makeDeterministicRng(rollRandoms(4)));
  });
  const [partnerRef, setPartnerRef] = useState(() => loadPartnerRef());

  const [pokemonList, setPokemonList] = useState<PokemonItem[]>([]);
  const [pokemonStatus, setPokemonStatus] = useState<LoadStatus>("loading");
  const [pokemonError, setPokemonError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    saveGame(gameState);
  }, [gameState]);

  useEffect(() => {
    savePartnerRef(partnerRef);
  }, [partnerRef]);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    setPokemonStatus("loading");
    setPokemonError(null);

    fetchPokemonByType(partnerRef.selectedType, controller.signal)
      .then((items) => {
        if (cancelled) return;
        setPokemonList(items);
        setPokemonStatus("success");
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        const message =
          err instanceof Error
            ? err.message
            : "Не удалось загрузить данные от партнёра";
        setPokemonList([]);
        setPokemonError(message);
        setPokemonStatus("error");
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [partnerRef.selectedType, reloadTick]);

  const playMove = useCallback((direction: Direction) => {
    const rolls = rollRandoms(2);
    setGameState((prev) => {
      const result = move(prev, direction, makeDeterministicRng(rolls));
      return result.moved ? result.state : prev;
    });
  }, []);

  const startNewGame = useCallback(() => {
    const rolls = rollRandoms(4);
    setGameState((prev) =>
      newGame(prev.bestScore, makeDeterministicRng(rolls), prev.tasks, prev.taskDraft)
    );
  }, []);

  const continueGame = useCallback(() => {
    setGameState((prev) => continueAfterWin(prev));
  }, []);

  const updateTaskDraft = useCallback((value: string) => {
    setGameState((prev) => setTaskDraftRule(prev, value));
  }, []);

  const addTask = useCallback(() => {
    const id =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `task-${Date.now()}-${Math.random()}`;
    setGameState((prev) => addTaskRule(prev, id));
  }, []);

  const removeTask = useCallback((id: string) => {
    setGameState((prev) => removeTaskRule(prev, id));
  }, []);

  const setSelectedType = useCallback((type: string) => {
    setPartnerRef((prev) => ({
      ...prev,
      selectedType: type,
    }));
  }, []);

  const selectMascot = useCallback((id: number | null) => {
    setPartnerRef((prev) => ({
      ...prev,
      selectedMascotId: id,
    }));
  }, []);

  const retryLoadPokemon = useCallback(() => {
    setReloadTick((n) => n + 1);
  }, []);

  const activeMascot = useMemo(() => {
    if (partnerRef.selectedMascotId === null || pokemonStatus !== "success") {
      return null;
    }
    return pokemonList.find((item) => item.id === partnerRef.selectedMascotId) ?? null;
  }, [partnerRef.selectedMascotId, pokemonList, pokemonStatus]);

  const mascotMissing =
    partnerRef.selectedMascotId !== null &&
    pokemonStatus === "success" &&
    activeMascot === null;

  const tilePokemonMap = useMemo(() => {
    const map = new Map<number, PokemonItem>();
    TILE_VALUES.forEach((value, idx) => {
      const item = pokemonList[idx];
      if (item) {
        map.set(value, item);
      }
    });
    return map;
  }, [pokemonList]);

  return (
    <GameContext.Provider
      value={{
        gameState,
        playMove,
        startNewGame,
        continueGame,
        updateTaskDraft,
        addTask,
        removeTask,
        selectedType: partnerRef.selectedType,
        setSelectedType,
        pokemonList,
        pokemonStatus,
        pokemonError,
        retryLoadPokemon,
        selectedMascotId: partnerRef.selectedMascotId,
        selectMascot,
        activeMascot,
        mascotMissing,
        tilePokemonMap,
      }}
    >
      {children}
    </GameContext.Provider>
  );
}

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) {
    throw new Error("useGame must be used inside GameProvider");
  }
  return ctx;
}
