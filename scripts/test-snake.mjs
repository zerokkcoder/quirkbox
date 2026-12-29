import assert from "node:assert/strict";
import { test } from "node:test";
import { BOARD_HEIGHT, BOARD_WIDTH, createGame, gameInterval, spawnFood, stepGame, turnGame } from "../src/features/snake-game/lib/game.ts";

test("new games start idle with a valid snake and food", () => {
  const game = createGame({ random: () => 0 });
  assert.equal(game.status, "idle");
  assert.equal(game.snake.length, 4);
  assert.equal(game.food?.x, 0);
  assert(!game.snake.some(point => point.x === game.food?.x && point.y === game.food?.y));
  assert.equal(stepGame(game), game);
});

test("direction changes cannot reverse and two quick turns are buffered", () => {
  let game = { ...createGame({ random: () => 0 }), status: "running" };
  game = turnGame(game, "left");
  assert.equal(game.queue.length, 0);
  game = turnGame(game, "up");
  game = turnGame(game, "left");
  assert.deepEqual(game.queue, ["up", "left"]);
  game = stepGame(game);
  assert.deepEqual(game.snake[0], { x: 20, y: 10 });
  assert.equal(game.direction, "up");
  game = stepGame(game);
  assert.deepEqual(game.snake[0], { x: 19, y: 10 });
  assert.equal(game.direction, "left");
});

test("eating grows the snake and raises the score", () => {
  const base = createGame({ random: () => 0 });
  const head = base.snake[0];
  const game = stepGame({
    ...base,
    status: "running",
    food: { x: head.x + 1, y: head.y },
  });
  assert.equal(game.snake.length, 5);
  assert.equal(game.score, 10);
  assert.equal(game.eaten, 1);
  assert.deepEqual(game.snake[0], { x: head.x + 1, y: head.y });
  assert(game.food && !game.snake.some(point => point.x === game.food?.x && point.y === game.food?.y));
});

test("walls end the game unless wrap mode is enabled", () => {
  const game = {
    ...createGame({ random: () => 0 }),
    snake: [{ x: BOARD_WIDTH - 1, y: 2 }, { x: BOARD_WIDTH - 2, y: 2 }],
    food: { x: 0, y: 0 },
    direction: "right",
    status: "running",
  };
  assert.equal(stepGame(game).status, "over");
  const wrapped = stepGame({ ...game, wrap: true });
  assert.equal(wrapped.status, "running");
  assert.deepEqual(wrapped.snake[0], { x: 0, y: 2 });
});

test("moving into the tail is legal unless the snake is growing", () => {
  const snake = [{ x: 2, y: 2 }, { x: 2, y: 3 }, { x: 1, y: 3 }, { x: 1, y: 2 }];
  const base = { ...createGame({ random: () => 0 }), snake, direction: "up", status: "running", food: { x: 8, y: 8 } };
  const moving = stepGame({ ...base, direction: "left" });
  assert.equal(moving.status, "running");
  const growing = stepGame({ ...base, direction: "left", food: { x: 1, y: 2 } });
  assert.equal(growing.status, "over");
});

test("food never spawns on the snake and a full board has no food", () => {
  const snake = Array.from({ length: BOARD_WIDTH * BOARD_HEIGHT - 1 }, (_, index) => ({
    x: index % BOARD_WIDTH,
    y: Math.floor(index / BOARD_WIDTH),
  }));
  const food = spawnFood(snake, () => 0.99);
  assert.deepEqual(food, { x: BOARD_WIDTH - 1, y: BOARD_HEIGHT - 1 });
  assert.equal(spawnFood([...snake, food], () => 0), null);
});

test("difficulty starts gently and accelerates only after three fruit", () => {
  assert.equal(gameInterval(0, "relaxed"), 220);
  assert.equal(gameInterval(3, "relaxed"), 220);
  assert.equal(gameInterval(8, "relaxed"), 210);
  assert.equal(gameInterval(100, "relaxed"), 175);
  assert.equal(gameInterval(0, "classic"), 170);
  assert.equal(gameInterval(100, "classic"), 100);
  assert.equal(gameInterval(0, "fast"), 120);
  assert.equal(gameInterval(100, "fast"), 65);
});
