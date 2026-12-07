export const SIZE = 4;
export const WINNING_TILE = 2048;

export type Direction = "left" | "right" | "up" | "down";
export type GameStatus = "playing" | "won" | "lost";
export type Board = number[][];

export interface Task {
  id: string;
  text: string;
}

export interface GameState {
  board: Board;
  score: number;
  bestScore: number;
  hasWon: boolean;
  status: GameStatus;
  tasks: Task[];
  taskDraft: string;
}

export function makeDeterministicRng(values: number[]): () => number {
  let index = 0;
  return () => {
    const val = values[index % values.length] ?? 0;
    index += 1;
    return val;
  };
}

export function createEmptyBoard(): Board {
  return Array.from({ length: SIZE }, () => Array<number>(SIZE).fill(0));
}

export function addTile(board: Board, rng: () => number = Math.random): boolean {
  const empty: Array<[number, number]> = [];

  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      if (board[r][c] === 0) {
        empty.push([r, c]);
      }
    }
  }

  if (empty.length === 0) return false;

  const [row, col] = empty[Math.floor(rng() * empty.length)];
  board[row][col] = rng() < 0.9 ? 2 : 4;
  return true;
}

export function newGame(
  bestScore = 0,
  rng: () => number = Math.random,
  tasks: Task[] = [],
  taskDraft = ""
): GameState {
  const board = createEmptyBoard();
  addTile(board, rng);
  addTile(board, rng);

  return {
    board,
    score: 0,
    bestScore: Math.max(0, bestScore),
    hasWon: false,
    status: "playing",
    tasks,
    taskDraft,
  };
}

export function mergeLine(line: number[]): { line: number[]; points: number } {
  const tiles = line.filter((value) => value !== 0);
  const merged: number[] = [];
  let points = 0;

  // За один ход плитка объединяется только один раз
  for (let i = 0; i < tiles.length; i += 1) {
    if (tiles[i] === tiles[i + 1]) {
      const doubled = tiles[i] * 2;
      merged.push(doubled);
      points += doubled;
      i += 1;
    } else {
      merged.push(tiles[i]);
    }
  }

  while (merged.length < SIZE) {
    merged.push(0);
  }

  return { line: merged, points };
}

export function hasMoves(board: Board): boolean {
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const value = board[r][c];
      if (value === 0) return true;
      if (c < SIZE - 1 && value === board[r][c + 1]) return true;
      if (r < SIZE - 1 && value === board[r + 1][c]) return true;
    }
  }
  return false;
}

export function move(
  state: GameState,
  direction: Direction,
  rng: () => number = Math.random
): { state: GameState; moved: boolean } {
  if (state.status !== "playing") {
    return { state, moved: false };
  }

  const steps: Record<Direction, [number, number]> = {
    left: [0, 1],
    right: [0, -1],
    up: [1, 0],
    down: [-1, 0],
  };

  const [dr, dc] = steps[direction];
  const startRow = dr === -1 ? SIZE - 1 : 0;
  const startCol = dc === -1 ? SIZE - 1 : 0;
  const nextBoard = createEmptyBoard();
  let points = 0;

  for (let lane = 0; lane < SIZE; lane += 1) {
    const cells: Array<[number, number]> = Array.from({ length: SIZE }, (_, i) => [
      dr === 0 ? lane : startRow + i * dr,
      dc === 0 ? lane : startCol + i * dc,
    ]);

    const result = mergeLine(cells.map(([r, c]) => state.board[r][c]));
    points += result.points;

    cells.forEach(([r, c], i) => {
      nextBoard[r][c] = result.line[i];
    });
  }

  const unchanged = nextBoard.every((row, r) =>
    row.every((value, c) => value === state.board[r][c])
  );

  if (unchanged) {
    return { state, moved: false };
  }

  addTile(nextBoard, rng);

  const nextScore = state.score + points;
  const nextBest = Math.max(state.bestScore, nextScore);
  const reachedWin = nextBoard.some((row) => row.some((value) => value >= WINNING_TILE));

  let nextStatus: GameStatus = state.status;
  let nextHasWon = state.hasWon;

  if (reachedWin && !state.hasWon) {
    nextHasWon = true;
    nextStatus = "won";
  } else if (!hasMoves(nextBoard)) {
    nextStatus = "lost";
  }

  return {
    moved: true,
    state: {
      ...state,
      board: nextBoard,
      score: nextScore,
      bestScore: nextBest,
      hasWon: nextHasWon,
      status: nextStatus,
    },
  };
}

export function continueAfterWin(state: GameState): GameState {
  if (state.status !== "won") return state;
  return {
    ...state,
    status: hasMoves(state.board) ? "playing" : "lost",
  };
}

export function setTaskDraft(state: GameState, value: string): GameState {
  return {
    ...state,
    taskDraft: value,
  };
}

export function addTask(state: GameState, id: string): GameState {
  const text = state.taskDraft.trim();
  if (!text) return state;
  if (state.tasks.some((task) => task.id === id)) return state;

  return {
    ...state,
    tasks: [...state.tasks, { id, text }],
    taskDraft: "",
  };
}

export function removeTask(state: GameState, id: string): GameState {
  return {
    ...state,
    tasks: state.tasks.filter((task) => task.id !== id),
  };
}

function isValidTasks(tasks: unknown): tasks is Task[] {
  if (!Array.isArray(tasks)) return false;
  const seenIds = new Set<string>();

  for (const item of tasks) {
    if (!item || typeof item !== "object") return false;
    const { id, text } = item as Partial<Task>;
    if (typeof id !== "string" || id.trim().length === 0) return false;
    if (typeof text !== "string" || text.trim().length === 0) return false;
    if (seenIds.has(id)) return false;
    seenIds.add(id);
  }

  return true;
}

export function isValidState(value: unknown): value is GameState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<GameState>;

  if (!Array.isArray(state.board) || state.board.length !== SIZE) return false;

  const validBoard = state.board.every(
    (row) =>
      Array.isArray(row) &&
      row.length === SIZE &&
      row.every(
        (tile) =>
          typeof tile === "number" &&
          Number.isSafeInteger(tile) &&
          tile >= 0 &&
          (tile === 0 || (tile >= 2 && Number.isInteger(Math.log2(tile))))
      )
  );

  if (!validBoard) return false;

  const hasTiles = state.board.some((row) => row.some((tile) => tile > 0));
  const hasWinningTile = state.board.some((row) =>
    row.some((tile) => tile >= WINNING_TILE)
  );
  const canMove = hasMoves(state.board);

  return (
    hasTiles &&
    typeof state.score === "number" &&
    Number.isSafeInteger(state.score) &&
    state.score >= 0 &&
    typeof state.bestScore === "number" &&
    Number.isSafeInteger(state.bestScore) &&
    state.bestScore >= 0 &&
    state.bestScore >= state.score &&
    typeof state.hasWon === "boolean" &&
    state.hasWon === hasWinningTile &&
    (state.status === "playing" || state.status === "won" || state.status === "lost") &&
    (state.status !== "playing" || canMove) &&
    (state.status !== "won" || hasWinningTile) &&
    (state.status !== "lost" || !canMove) &&
    isValidTasks(state.tasks) &&
    typeof state.taskDraft === "string"
  );
}
