import { create } from "zustand";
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

function rollRandoms(count: number): number[] {
  return Array.from({ length: count }, () => Math.random());
}

function createInitialGameState(): GameState {
  const saved = loadGame();
  if (saved) return saved;
  const fresh = newGame(0, makeDeterministicRng(rollRandoms(4)));
  saveGame(fresh);
  return fresh;
}

interface GameStore {
  gameState: GameState;
  selectedType: string;
  selectedMascotId: number | null;
  selectedMascotType: string | null;

  playMove: (direction: Direction) => void;
  startNewGame: () => void;
  continueGame: () => void;
  updateTaskDraft: (value: string) => void;
  addTask: () => void;
  removeTask: (id: string) => void;

  setSelectedType: (type: string) => void;
  selectMascot: (id: number | null, mascotType?: string | null) => void;
  hydrate: () => void;
}

const initialPartnerRef = loadPartnerRef();

export const useGameStore = create<GameStore>((set) => ({
  gameState: createInitialGameState(),
  selectedType: initialPartnerRef.selectedType,
  selectedMascotId: initialPartnerRef.selectedMascotId,
  selectedMascotType: initialPartnerRef.selectedMascotType,

  playMove: (direction) => {
    const rolls = rollRandoms(2);
    set((state) => {
      const result = move(state.gameState, direction, makeDeterministicRng(rolls));
      if (!result.moved) return state;
      saveGame(result.state);
      return { gameState: result.state };
    });
  },

  startNewGame: () => {
    const rolls = rollRandoms(4);
    set((state) => {
      const next = newGame(
        state.gameState.bestScore,
        makeDeterministicRng(rolls),
        state.gameState.tasks,
        state.gameState.taskDraft
      );
      saveGame(next);
      return { gameState: next };
    });
  },

  continueGame: () =>
    set((state) => {
      const next = continueAfterWin(state.gameState);
      saveGame(next);
      return { gameState: next };
    }),

  updateTaskDraft: (value) =>
    set((state) => {
      const next = setTaskDraftRule(state.gameState, value);
      saveGame(next);
      return { gameState: next };
    }),

  addTask: () => {
    const id =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `task-${Date.now()}-${Math.random()}`;
    set((state) => {
      const next = addTaskRule(state.gameState, id);
      if (next === state.gameState) return state;
      saveGame(next);
      return { gameState: next };
    });
  },

  removeTask: (id) =>
    set((state) => {
      const next = removeTaskRule(state.gameState, id);
      saveGame(next);
      return { gameState: next };
    }),

  setSelectedType: (type) =>
    set((state) => {
      savePartnerRef({
        selectedType: type,
        selectedMascotId: state.selectedMascotId,
        selectedMascotType: state.selectedMascotType,
      });
      return { selectedType: type };
    }),

  selectMascot: (id, mascotType) =>
    set((state) => {
      const nextMascotType =
        id === null
          ? null
          : mascotType !== undefined
            ? mascotType
            : state.selectedType;
      savePartnerRef({
        selectedType: state.selectedType,
        selectedMascotId: id,
        selectedMascotType: nextMascotType,
      });
      return {
        selectedMascotId: id,
        selectedMascotType: nextMascotType,
      };
    }),

  hydrate: () => {
    const partnerRef = loadPartnerRef();
    set({
      gameState: createInitialGameState(),
      selectedType: partnerRef.selectedType,
      selectedMascotId: partnerRef.selectedMascotId,
      selectedMascotType: partnerRef.selectedMascotType,
    });
  },
}));
