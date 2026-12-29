import assert from "node:assert/strict";
import { test } from "node:test";
import { TETRIS_HEIGHT, TETRIS_WIDTH, createTetris, hardDrop, movePiece, rotatePiece, softDrop, stepTetris, tetrisInterval } from "../src/features/tetris-game/lib/tetris.ts";

test("seven-bag setup contains every piece exactly once", () => {
  const game = createTetris({ random: () => 0 });
  const pieces = [game.active.type, ...game.queue, ...game.bag];
  assert.deepEqual(new Set(pieces), new Set(["I", "J", "L", "O", "S", "T", "Z"]));
  assert.equal(pieces.length, 7);
});

test("movement respects walls and rotation changes orientation", () => {
  const game = { ...createTetris({ random: () => 0 }), status: "running" };
  const left = movePiece({ ...game, active: { ...game.active, x: 0 } }, -1);
  assert.equal(left.active.x, 0);
  const moved = movePiece(game, 1);
  assert.equal(moved.active.x, game.active.x + 1);
  const rotated = rotatePiece({ ...game, active: { ...game.active, type: "T", matrix: [[0,1,0],[1,1,1],[0,0,0]] } }, true);
  assert.notDeepEqual(rotated.active.matrix, [[0,1,0],[1,1,1],[0,0,0]]);
});

test("soft drop and hard drop move, lock and score", () => {
  let game = { ...createTetris({ random: () => 0 }), status: "running" };
  const startY = game.active.y;
  game = softDrop(game, () => 0);
  assert.equal(game.active.y, startY + 1);
  assert.equal(game.score, 1);
  const dropped = hardDrop({ ...game, score: 0 }, () => 0);
  assert(dropped.score > 0);
  assert(dropped.board.some(Boolean));
  assert(dropped.active !== game.active);
});

test("a vertical I tetromino clears four rows and awards a Tetris", () => {
  const board = Array(TETRIS_WIDTH * TETRIS_HEIGHT).fill(null);
  for (let y = TETRIS_HEIGHT - 4; y < TETRIS_HEIGHT; y += 1) {
    for (let x = 1; x < TETRIS_WIDTH; x += 1) board[y * TETRIS_WIDTH + x] = "J";
  }
  const base = createTetris({ random: () => 0 });
  const game = {
    ...base,
    board,
    status: "running",
    active: { type: "I", matrix: [[1,0,0,0],[1,0,0,0],[1,0,0,0],[1,0,0,0]], x: 0, y: 0 },
    score: 0,
  };
  const result = hardDrop(game, () => 0);
  assert.equal(result.lines, 4);
  assert.equal(result.score, 832);
  assert.equal(result.level, 1);
});

test("gravity locks at the floor and never moves while paused", () => {
  const base = { ...createTetris({ random: () => 0 }), status: "running" };
  const floor = { ...base, active: { ...base.active, y: TETRIS_HEIGHT - 1 } };
  assert.notEqual(stepTetris(floor, () => 0), floor);
  const paused = { ...base, status: "paused" };
  assert.equal(stepTetris(paused, () => 0), paused);
});

test("difficulty is approachable and accelerates by level", () => {
  assert.equal(tetrisInterval(1, "relaxed"), 1000);
  assert.equal(tetrisInterval(5, "relaxed"), 720);
  assert.equal(tetrisInterval(100, "relaxed"), 160);
  assert.equal(tetrisInterval(1, "classic"), 720);
  assert.equal(tetrisInterval(1, "fast"), 470);
});
