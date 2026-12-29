export const TETRIS_WIDTH = 10;
export const TETRIS_HEIGHT = 20;
export const TETRIS_SPEEDS = ["relaxed", "classic", "fast"] as const;
export type TetrisSpeed = (typeof TETRIS_SPEEDS)[number];
export type PieceType = "I" | "J" | "L" | "O" | "S" | "T" | "Z";
export type BoardCell = PieceType | null;
export type Piece = { type: PieceType; matrix: number[][]; x: number; y: number };
export type TetrisStatus = "idle" | "running" | "paused" | "over";
export type TetrisState = {
  board: BoardCell[];
  active: Piece;
  queue: PieceType[];
  bag: PieceType[];
  score: number;
  lines: number;
  level: number;
  status: TetrisStatus;
};

const PIECES: PieceType[] = ["I", "J", "L", "O", "S", "T", "Z"];
const SHAPES: Record<PieceType, number[][]> = {
  I: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
  J: [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
  L: [[0, 0, 1], [1, 1, 1], [0, 0, 0]],
  O: [[1, 1], [1, 1]],
  S: [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
  T: [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
  Z: [[1, 1, 0], [0, 1, 1], [0, 0, 0]],
};
const SPEED: Record<TetrisSpeed, { start: number; acceleration: number; minimum: number }> = {
  relaxed: { start: 1000, acceleration: 70, minimum: 160 },
  classic: { start: 720, acceleration: 55, minimum: 95 },
  fast: { start: 470, acceleration: 40, minimum: 60 },
};

export function pieceShape(type: PieceType) { return SHAPES[type]; }

export function tetrisInterval(level: number, speed: TetrisSpeed) {
  const config = SPEED[speed];
  return Math.max(config.minimum, config.start - Math.max(0, level - 1) * config.acceleration);
}

function shuffledBag(random: () => number) {
  const bag = [...PIECES];
  for (let index = bag.length - 1; index > 0; index -= 1) {
    const swap = Math.min(index, Math.floor(random() * (index + 1)));
    [bag[index], bag[swap]] = [bag[swap], bag[index]];
  }
  return bag;
}

function drawPieces(queue: PieceType[], bag: PieceType[], count: number, random: () => number) {
  const nextQueue = [...queue];
  let nextBag = [...bag];
  while (nextQueue.length < count) {
    if (!nextBag.length) nextBag = shuffledBag(random);
    nextQueue.push(nextBag.pop()!);
  }
  return { queue: nextQueue, bag: nextBag };
}

function makePiece(type: PieceType): Piece {
  const matrix = SHAPES[type].map(row => [...row]);
  return { type, matrix, x: Math.floor((TETRIS_WIDTH - matrix[0].length) / 2), y: 0 };
}

export function collides(board: BoardCell[], piece: Piece, x = piece.x, y = piece.y, matrix = piece.matrix) {
  for (let row = 0; row < matrix.length; row += 1) {
    for (let column = 0; column < matrix[row].length; column += 1) {
      if (!matrix[row][column]) continue;
      const boardX = x + column;
      const boardY = y + row;
      if (boardX < 0 || boardX >= TETRIS_WIDTH || boardY >= TETRIS_HEIGHT) return true;
      if (boardY >= 0 && board[boardY * TETRIS_WIDTH + boardX]) return true;
    }
  }
  return false;
}

export function createTetris(options: { random?: () => number } = {}): TetrisState {
  const random = options.random ?? Math.random;
  const drawn = drawPieces([], [], 4, random);
  const queue = drawn.queue.slice(1);
  return {
    board: Array<BoardCell>(TETRIS_WIDTH * TETRIS_HEIGHT).fill(null),
    active: makePiece(drawn.queue[0]),
    queue,
    bag: drawn.bag,
    score: 0,
    lines: 0,
    level: 1,
    status: "idle",
  };
}

export function movePiece(state: TetrisState, direction: -1 | 1): TetrisState {
  if (state.status !== "running" || collides(state.board, state.active, state.active.x + direction)) return state;
  return { ...state, active: { ...state.active, x: state.active.x + direction } };
}

function rotated(matrix: number[][], clockwise: boolean) {
  const size = matrix.length;
  return matrix.map((_, row) => matrix.map((_, column) => clockwise
    ? matrix[size - 1 - column][row]
    : matrix[column][size - 1 - row]));
}

export function rotatePiece(state: TetrisState, clockwise = true): TetrisState {
  if (state.status !== "running") return state;
  const matrix = rotated(state.active.matrix, clockwise);
  for (const [offsetX, offsetY] of [[0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0], [0, -1]]) {
    if (!collides(state.board, state.active, state.active.x + offsetX, state.active.y + offsetY, matrix)) {
      return { ...state, active: { ...state.active, matrix, x: state.active.x + offsetX, y: state.active.y + offsetY } };
    }
  }
  return state;
}

function lockPiece(state: TetrisState, random: () => number): TetrisState {
  const board = [...state.board];
  for (let row = 0; row < state.active.matrix.length; row += 1) {
    for (let column = 0; column < state.active.matrix[row].length; column += 1) {
      if (!state.active.matrix[row][column]) continue;
      const x = state.active.x + column;
      const y = state.active.y + row;
      if (y < 0) return { ...state, status: "over" };
      board[y * TETRIS_WIDTH + x] = state.active.type;
    }
  }
  let cleared = 0;
  for (let y = TETRIS_HEIGHT - 1; y >= 0; y -= 1) {
    if (board.slice(y * TETRIS_WIDTH, (y + 1) * TETRIS_WIDTH).every(Boolean)) {
      board.splice(y * TETRIS_WIDTH, TETRIS_WIDTH);
      board.unshift(...Array<BoardCell>(TETRIS_WIDTH).fill(null));
      cleared += 1;
      y += 1;
    }
  }
  const lines = state.lines + cleared;
  const level = Math.floor(lines / 10) + 1;
  const score = state.score + ([0, 100, 300, 500, 800][cleared] ?? 800) * state.level;
  const drawn = drawPieces(state.queue, state.bag, 4, random);
  const active = makePiece(drawn.queue[0]);
  return {
    ...state,
    board,
    active,
    queue: drawn.queue.slice(1),
    bag: drawn.bag,
    score,
    lines,
    level,
    status: collides(board, active) ? "over" : "running",
  };
}

export function stepTetris(state: TetrisState, random: () => number = Math.random): TetrisState {
  if (state.status !== "running") return state;
  if (!collides(state.board, state.active, state.active.x, state.active.y + 1)) {
    return { ...state, active: { ...state.active, y: state.active.y + 1 } };
  }
  return lockPiece(state, random);
}

export function softDrop(state: TetrisState, random: () => number = Math.random): TetrisState {
  if (state.status !== "running") return state;
  if (!collides(state.board, state.active, state.active.x, state.active.y + 1)) {
    return { ...state, score: state.score + 1, active: { ...state.active, y: state.active.y + 1 } };
  }
  return lockPiece(state, random);
}

export function hardDrop(state: TetrisState, random: () => number = Math.random): TetrisState {
  if (state.status !== "running") return state;
  let distance = 0;
  while (!collides(state.board, state.active, state.active.x, state.active.y + distance + 1)) distance += 1;
  return lockPiece({ ...state, score: state.score + distance * 2, active: { ...state.active, y: state.active.y + distance } }, random);
}

export function ghostY(state: TetrisState) {
  let y = state.active.y;
  while (!collides(state.board, state.active, state.active.x, y + 1)) y += 1;
  return y;
}
