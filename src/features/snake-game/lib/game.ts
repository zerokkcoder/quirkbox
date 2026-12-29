export const BOARD_WIDTH = 40;
export const BOARD_HEIGHT = 22;

export type Point = { x: number; y: number };
export type Direction = "up" | "down" | "left" | "right";
export type GameStatus = "idle" | "running" | "paused" | "over" | "won";
export const GAME_SPEEDS = ["relaxed", "classic", "fast"] as const;
export type GameSpeed = (typeof GAME_SPEEDS)[number];

export type GameState = {
  snake: Point[];
  food: Point | null;
  direction: Direction;
  queue: Direction[];
  score: number;
  eaten: number;
  status: GameStatus;
  wrap: boolean;
};

const VECTORS: Record<Direction, Point> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const OPPOSITE: Record<Direction, Direction> = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};

const SPEED_CONFIG: Record<GameSpeed, { start: number; acceleration: number; cap: number; minimum: number }> = {
  relaxed: { start: 220, acceleration: 2, cap: 45, minimum: 175 },
  classic: { start: 170, acceleration: 3, cap: 70, minimum: 100 },
  fast: { start: 120, acceleration: 3, cap: 55, minimum: 65 },
};

export function gameInterval(eaten: number, speed: GameSpeed) {
  const config = SPEED_CONFIG[speed];
  const increase = Math.max(0, eaten - 3) * config.acceleration;
  return Math.max(config.minimum, config.start - Math.min(config.cap, increase));
}

export function spawnFood(snake: Point[], random: () => number = Math.random): Point | null {
  const occupied = new Set(snake.map(point => `${point.x},${point.y}`));
  const free: Point[] = [];
  for (let y = 0; y < BOARD_HEIGHT; y += 1) {
    for (let x = 0; x < BOARD_WIDTH; x += 1) {
      if (!occupied.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  if (!free.length) return null;
  return free[Math.min(free.length - 1, Math.floor(random() * free.length))];
}

export function createGame(options: { wrap?: boolean; random?: () => number } = {}): GameState {
  const centerX = Math.floor(BOARD_WIDTH / 2);
  const centerY = Math.floor(BOARD_HEIGHT / 2);
  const snake: Point[] = Array.from({ length: 4 }, (_, index) => ({ x: centerX - index, y: centerY }));
  return {
    snake,
    food: spawnFood(snake, options.random),
    direction: "right",
    queue: [],
    score: 0,
    eaten: 0,
    status: "idle",
    wrap: options.wrap ?? false,
  };
}

export function turnGame(state: GameState, direction: Direction): GameState {
  if (state.status === "over" || state.status === "won" || state.queue.length >= 2) return state;
  const effective = state.queue.at(-1) ?? state.direction;
  if (direction === effective || direction === OPPOSITE[effective]) return state;
  return { ...state, queue: [...state.queue, direction] };
}

export function stepGame(state: GameState): GameState {
  if (state.status !== "running") return state;
  const direction = state.queue[0] ?? state.direction;
  const queue = state.queue.slice(state.queue.length && state.queue[0] === direction ? 1 : 0);
  const vector = VECTORS[direction];
  const current = state.snake[0];
  let head = { x: current.x + vector.x, y: current.y + vector.y };

  if (head.x < 0 || head.x >= BOARD_WIDTH || head.y < 0 || head.y >= BOARD_HEIGHT) {
    if (!state.wrap) return { ...state, direction, queue, status: "over" };
    head = { x: (head.x + BOARD_WIDTH) % BOARD_WIDTH, y: (head.y + BOARD_HEIGHT) % BOARD_HEIGHT };
  }

  const eats = state.food !== null && head.x === state.food.x && head.y === state.food.y;
  const body = eats ? state.snake : state.snake.slice(0, -1);
  if (body.some(point => point.x === head.x && point.y === head.y)) {
    return { ...state, direction, queue, status: "over" };
  }

  const snake = eats ? [head, ...state.snake] : [head, ...state.snake.slice(0, -1)];
  if (!eats) return { ...state, snake, direction, queue };

  const eaten = state.eaten + 1;
  if (snake.length === BOARD_WIDTH * BOARD_HEIGHT) {
    return { ...state, snake, food: null, direction, queue, score: state.score + 10, eaten, status: "won" };
  }
  return {
    ...state,
    snake,
    food: spawnFood(snake),
    direction,
    queue,
    score: state.score + 10,
    eaten,
  };
}
