import { describe, expect, it } from "vitest";
import {
  addTask,
  continueAfterWin,
  hasMoves,
  isValidState,
  mergeLine,
  move,
  newGame,
  removeTask,
  setTaskDraft,
  type GameState,
} from "./logic";

function makeState(overrides: Partial<GameState> = {}): GameState {
  return {
    board: [
      [2, 2, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    score: 0,
    bestScore: 0,
    hasWon: false,
    status: "playing",
    tasks: [],
    taskDraft: "",
    ...overrides,
  };
}

describe("2048 game logic", () => {
  it("newGame starts with two tiles and zero score while keeping tasks and draft", () => {
    const existingTasks = [{ id: "t1", text: "Собрать 128" }];
    const state = newGame(100, () => 0, existingTasks, "черновик");
    const nonZero = state.board.flat().filter((v) => v > 0);

    expect(state.board).toHaveLength(4);
    expect(nonZero).toHaveLength(2);
    expect(nonZero.every((v) => v === 2 || v === 4)).toBe(true);
    expect(state.score).toBe(0);
    expect(state.bestScore).toBe(100);
    expect(state.status).toBe("playing");
    expect(state.hasWon).toBe(false);
    expect(state.tasks).toEqual(existingTasks);
    expect(state.taskDraft).toBe("черновик");
  });

  it("mergeLine merges equal adjacent tiles once per move", () => {
    expect(mergeLine([2, 0, 2, 0])).toEqual({ line: [4, 0, 0, 0], points: 4 });
    expect(mergeLine([2, 2, 2, 2])).toEqual({ line: [4, 4, 0, 0], points: 8 });
    expect(mergeLine([4, 2, 2, 0])).toEqual({ line: [4, 4, 0, 0], points: 4 });
    expect(mergeLine([2, 4, 8, 16])).toEqual({ line: [2, 4, 8, 16], points: 0 });
  });

  it("move shifts and merges in all 4 directions and updates score", () => {
    const base = makeState();

    const left = move(base, "left", () => 0.5);
    expect(left.moved).toBe(true);
    expect(left.state.board[0][0]).toBe(4);
    expect(left.state.score).toBe(4);
    expect(left.state.bestScore).toBe(4);

    const right = move(base, "right", () => 0.5);
    expect(right.moved).toBe(true);
    expect(right.state.board[0][3]).toBe(4);
    expect(right.state.score).toBe(4);

    const verticalBase = makeState({
      board: [
        [4, 0, 0, 0],
        [4, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
      ],
    });

    const down = move(verticalBase, "down", () => 0.5);
    expect(down.moved).toBe(true);
    expect(down.state.board[3][0]).toBe(8);
    expect(down.state.score).toBe(8);

    const up = move(verticalBase, "up", () => 0.5);
    expect(up.moved).toBe(true);
    expect(up.state.board[0][0]).toBe(8);
    expect(up.state.score).toBe(8);
  });

  it("does not spawn a tile when move changes nothing", () => {
    const state = makeState({
      board: [
        [2, 4, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
      ],
    });

    const result = move(state, "left", () => 0);
    expect(result.moved).toBe(false);
    expect(result.state).toBe(state);
  });

  it("detects win at 2048 and allows continuing (or switches to lost if no moves)", () => {
    const state = makeState({
      board: [
        [1024, 1024, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
      ],
      score: 1000,
      bestScore: 1000,
    });

    const result = move(state, "left", () => 0);
    expect(result.moved).toBe(true);
    expect(result.state.status).toBe("won");
    expect(result.state.hasWon).toBe(true);
    expect(result.state.score).toBe(3048);

    const continued = continueAfterWin(result.state);
    expect(continued.status).toBe("playing");

    const lockedWin = makeState({
      board: [
        [2048, 4, 2, 4],
        [4, 2, 4, 2],
        [2, 4, 2, 4],
        [4, 2, 4, 8],
      ],
      hasWon: true,
      status: "won",
    });
    expect(continueAfterWin(lockedWin).status).toBe("lost");
  });

  it("detects loss when no moves remain", () => {
    const fullBoard = [
      [2, 4, 2, 4],
      [4, 2, 4, 2],
      [2, 4, 2, 4],
      [4, 2, 4, 8],
    ];
    expect(hasMoves(fullBoard)).toBe(false);

    const lockBoard = makeState({
      board: [
        [8, 16, 8, 16],
        [16, 8, 16, 8],
        [8, 16, 8, 16],
        [16, 8, 0, 32],
      ],
      score: 200,
      bestScore: 200,
    });

    const res = move(lockBoard, "left", () => 0);
    expect(res.moved).toBe(true);
    expect(res.state.status).toBe("lost");
  });

  it("supports adding and removing tasks cleanly", () => {
    let state = makeState();
    state = setTaskDraft(state, "  Собрать 256  ");
    state = addTask(state, "id-1");
    expect(state.tasks).toEqual([{ id: "id-1", text: "Собрать 256" }]);
    expect(state.taskDraft).toBe("");

    state = removeTask(state, "id-1");
    expect(state.tasks).toEqual([]);
  });

  it("validates saved state and rejects corrupted data", () => {
    const valid = newGame(0, () => 0);
    expect(isValidState(valid)).toBe(true);
    expect(isValidState(null)).toBe(false);
    expect(isValidState({ board: [] })).toBe(false);

    // bestScore < score
    expect(isValidState({ ...valid, score: 50, bestScore: 10 })).toBe(false);

    // status: "won" without 2048 tile
    expect(isValidState({ ...valid, status: "won", hasWon: false })).toBe(false);

    // duplicate task IDs
    expect(
      isValidState({
        ...valid,
        tasks: [
          { id: "dup", text: "Первая" },
          { id: "dup", text: "Вторая" },
        ],
      })
    ).toBe(false);

    // non-power-of-2 tile
    expect(
      isValidState({
        ...valid,
        board: [
          [3, 0, 0, 0],
          [0, 0, 0, 0],
          [0, 0, 0, 0],
          [0, 0, 0, 0],
        ],
      })
    ).toBe(false);
  });
});
