"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { GaugeIcon, Maximize2Icon, Minimize2Icon, PauseIcon, PlayIcon, RotateCcwIcon, Volume2Icon, VolumeXIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createRetroAudio } from "@/features/retro-games/lib/audio";
import type { Messages } from "@/lib/i18n";
import { TETRIS_HEIGHT, TETRIS_SPEEDS, TETRIS_WIDTH, createTetris, ghostY, hardDrop, movePiece, pieceShape, rotatePiece, softDrop, stepTetris, tetrisInterval, type PieceType, type TetrisSpeed, type TetrisState } from "../lib/tetris";

type Labels = Messages["tetrisGame"];
type Dimensions = { width: number; height: number };
type Effects = { flashAt: number; rows: number[] };

const BEST_KEY = "starrudder-tetris-best";
const BEST_EVENT = "starrudder-tetris-best-change";
const HUD_HEIGHT = 40;
const CONTROLS_HEIGHT = 48;
const COLORS: Record<PieceType, string> = { I: "#55def2", J: "#718dff", L: "#ffb255", O: "#ffe16c", S: "#74ec92", T: "#cb7cff", Z: "#ff7070" };

function readBest() { try { const value = Number.parseInt(localStorage.getItem(BEST_KEY) ?? "0", 10); return Number.isFinite(value) && value > 0 ? value : 0; } catch { return 0; } }
function subscribeBest(onChange: () => void) { window.addEventListener("storage", onChange); window.addEventListener(BEST_EVENT, onChange); return () => { window.removeEventListener("storage", onChange); window.removeEventListener(BEST_EVENT, onChange); }; }
function subscribeFullscreen(onChange: () => void) { document.addEventListener("fullscreenchange", onChange); return () => document.removeEventListener("fullscreenchange", onChange); }
function subscribeNever() { return () => {}; }

function drawCell(context: CanvasRenderingContext2D, x: number, y: number, size: number, color: string, alpha = 1) {
  const inset = Math.max(1, size * 0.08);
  context.globalAlpha = alpha;
  context.fillStyle = color;
  context.fillRect(x + inset, y + inset, size - inset * 2, size - inset * 2);
  context.fillStyle = "rgba(255,255,255,.28)";
  context.fillRect(x + inset * 1.7, y + inset * 1.7, size - inset * 3.4, Math.max(1.5, size * 0.12));
  context.globalAlpha = 1;
}

function drawBoard(context: CanvasRenderingContext2D, dimensions: Dimensions, game: TetrisState, effects: Effects, now: number) {
  const { width, height } = dimensions;
  if (!width || !height) return;
  const playHeight = Math.max(1, height - HUD_HEIGHT - CONTROLS_HEIGHT);
  const cell = Math.min(width / 17, playHeight / TETRIS_HEIGHT);
  const boardWidth = cell * TETRIS_WIDTH;
  const boardHeight = cell * TETRIS_HEIGHT;
  const offsetX = (width - boardWidth) / 2;
  const offsetY = HUD_HEIGHT + (playHeight - boardHeight) / 2;
  context.clearRect(0, 0, width, height);
  context.fillStyle = "#020906"; context.fillRect(0, 0, width, height);
  context.fillStyle = "#081b13"; context.fillRect(offsetX, offsetY, boardWidth, boardHeight);
  context.strokeStyle = "rgba(132,255,170,.1)"; context.lineWidth = 1; context.beginPath();
  for (let x = 1; x < TETRIS_WIDTH; x += 1) { const px = Math.round(offsetX + x * cell) + 0.5; context.moveTo(px, offsetY); context.lineTo(px, offsetY + boardHeight); }
  for (let y = 1; y < TETRIS_HEIGHT; y += 1) { const py = Math.round(offsetY + y * cell) + 0.5; context.moveTo(offsetX, py); context.lineTo(offsetX + boardWidth, py); }
  context.stroke();
  context.save(); context.strokeStyle = "rgba(164,255,187,.62)"; context.lineWidth = 2; context.shadowColor = "rgba(105,255,142,.35)"; context.shadowBlur = 8; context.strokeRect(offsetX + 1, offsetY + 1, boardWidth - 2, boardHeight - 2); context.restore();

  game.board.forEach((value, index) => { if (value) drawCell(context, offsetX + (index % TETRIS_WIDTH) * cell, offsetY + Math.floor(index / TETRIS_WIDTH) * cell, cell, COLORS[value]); });
  const ghost = ghostY(game);
  game.active.matrix.forEach((row, rowIndex) => row.forEach((value, columnIndex) => {
    if (!value) return;
    const x = game.active.x + columnIndex;
    const y = ghost + rowIndex;
    if (y >= 0) drawCell(context, offsetX + x * cell, offsetY + y * cell, cell, COLORS[game.active.type], 0.18);
  }));
  game.active.matrix.forEach((row, rowIndex) => row.forEach((value, columnIndex) => {
    if (!value) return;
    const x = game.active.x + columnIndex;
    const y = game.active.y + rowIndex;
    if (y >= 0) drawCell(context, offsetX + x * cell, offsetY + y * cell, cell, COLORS[game.active.type]);
  }));

  const age = now - effects.flashAt;
  if (age >= 0 && age < 260) {
    context.fillStyle = `rgba(216,255,224,${(1 - age / 260) * 0.4})`;
    for (const row of effects.rows) context.fillRect(offsetX, offsetY + row * cell, boardWidth, cell);
  }

  const previewCell = Math.min(18, cell * 0.72);
  const panelX = offsetX + boardWidth + Math.max(18, cell * 1.2);
  if (panelX + previewCell * 4 + 4 < width) {
    context.fillStyle = "rgba(175,255,196,.48)"; context.font = "700 9px monospace"; context.textAlign = "left"; context.fillText("NEXT", panelX, offsetY + 12);
    const next = game.queue[0];
    if (next) {
      const shape = pieceShape(next);
      shape.forEach((row, y) => row.forEach((value, x) => { if (value) drawCell(context, panelX + x * previewCell, offsetY + 25 + y * previewCell, previewCell, COLORS[next]); }));
    }
  }
}

export function TetrisGameTool({ labels: l }: { labels: Labels }) {
  const [game, setGame] = useState<TetrisState>(() => createTetris());
  const [speed, setSpeed] = useState<TetrisSpeed>("relaxed");
  const [muted, setMuted] = useState(false);
  const [sessionBest, setSessionBest] = useState(0);
  const storedBest = useSyncExternalStore(subscribeBest, readBest, () => 0);
  const isFullscreen = useSyncExternalStore(subscribeFullscreen, () => Boolean(document.fullscreenElement), () => false);
  const fullscreenSupported = useSyncExternalStore(subscribeNever, () => Boolean(document.fullscreenEnabled), () => false);
  const best = Math.max(storedBest, sessionBest);
  const audioRef = useRef<ReturnType<typeof createRetroAudio> | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playAreaRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const dimensionsRef = useRef<Dimensions>({ width: 0, height: 0 });
  const gameRef = useRef(game);
  const speedRef = useRef<TetrisSpeed>("relaxed");
  const bestRef = useRef(best);
  const mutedRef = useRef(false);
  const effectsRef = useRef<Effects>({ flashAt: -1, rows: [] });
  const renderRef = useRef<() => void>(() => {});
  const swipeRef = useRef<{ id: number; x: number; y: number } | null>(null);
  useEffect(() => { bestRef.current = best; }, [best]);
  useEffect(() => () => audioRef.current?.close(), []);

  const playSound = useCallback((kind: Parameters<ReturnType<typeof createRetroAudio>["play"]>[0]) => {
    if (mutedRef.current || typeof window === "undefined") return;
    if (!audioRef.current) audioRef.current = createRetroAudio();
    audioRef.current.play(kind);
  }, []);

  const recordBest = useCallback((score: number) => {
    if (score <= bestRef.current) return;
    bestRef.current = score; setSessionBest(score);
    try { localStorage.setItem(BEST_KEY, String(score)); window.dispatchEvent(new Event(BEST_EVENT)); } catch { /* Keep the session score. */ }
  }, []);

  const commit = useCallback((next: TetrisState) => {
    const previous = gameRef.current;
    if (next === previous) return;
    if (next.lines > previous.lines) {
      const count = next.lines - previous.lines;
      effectsRef.current.rows = Array.from({ length: count }, (_, index) => TETRIS_HEIGHT - 1 - index);
      effectsRef.current.flashAt = performance.now();
      playSound("clear");
    }
    if (previous.status === "running" && next.status === "over") playSound("over");
    gameRef.current = next; recordBest(next.score); setGame(next); renderRef.current();
  }, [playSound, recordBest]);

  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const context = canvas.getContext("2d", { alpha: false }); if (!context) return;
    const current = () => { const { width, height } = dimensionsRef.current; drawBoard(context, { width, height }, gameRef.current, effectsRef.current, performance.now()); };
    renderRef.current = current;
    const resize = () => { const rect = canvas.getBoundingClientRect(); const dpr = Math.min(window.devicePixelRatio || 1, 1.5); const width = Math.max(1, Math.round(rect.width * dpr)); const height = Math.max(1, Math.round(rect.height * dpr)); if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; } context.setTransform(dpr, 0, 0, dpr, 0, 0); dimensionsRef.current = { width: rect.width, height: rect.height }; current(); };
    const observer = new ResizeObserver(resize); observer.observe(canvas); resize(); return () => { observer.disconnect(); renderRef.current = () => {}; };
  }, []);

  useEffect(() => {
    const context = canvasRef.current?.getContext("2d", { alpha: false }); if (!context) return;
    renderRef.current = () => { const { width, height } = dimensionsRef.current; drawBoard(context, { width, height }, gameRef.current, effectsRef.current, performance.now()); };
    renderRef.current();
    let frame = 0, last = performance.now(), accumulator = 0, lastPaint = 0;
    const loop = (now: number) => {
      const current = gameRef.current; const delta = Math.min(100, now - last); last = now;
      if (current.status === "running") {
        accumulator += delta; const interval = tetrisInterval(current.level, speedRef.current);
        if (accumulator >= interval) { accumulator %= interval; commit(stepTetris(current)); }
        else if (now - lastPaint >= 50) { lastPaint = now; const { width, height } = dimensionsRef.current; drawBoard(context, { width, height }, current, effectsRef.current, now); }
      } else accumulator = 0;
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop); return () => cancelAnimationFrame(frame);
  }, [commit]);

  function focusArea() { (document.fullscreenElement ? screenRef.current : playAreaRef.current)?.focus({ preventScroll: true }); }
  async function toggleFullscreen() { try { if (document.fullscreenElement) await document.exitFullscreen(); else { await screenRef.current?.requestFullscreen(); screenRef.current?.focus({ preventScroll: true }); } } catch { /* Browser policy can reject fullscreen. */ } }
  function start() { playSound(game.status === "paused" ? "resume" : "start"); const next = game.status === "over" ? createTetris() : gameRef.current; commit({ ...next, status: "running" }); focusArea(); }
  function restart() { playSound("start"); commit({ ...createTetris(), status: "running" }); focusArea(); }
  function primary() { if (game.status === "running") { playSound("pause"); commit({ ...gameRef.current, status: "paused" }); } else start(); focusArea(); }
  function act(mutator: (state: TetrisState) => TetrisState, sound?: Parameters<typeof playSound>[0]) {
    const previous = gameRef.current;
    const next = mutator(previous);
    if (next !== previous) {
      commit(next);
      if (sound && !(next.lines > previous.lines && sound === "drop")) playSound(sound);
    }
    focusArea();
  }
  function toggleSound() { const next = !muted; mutedRef.current = next; setMuted(next); if (!next) playSound("resume"); }

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const tag = (event.target as HTMLElement).tagName;
    if (["INPUT", "SELECT", "TEXTAREA"].includes(tag)) return;
    if ((event.key === " " || event.key === "Enter") && tag === "BUTTON") return;
    const key = event.key.toLowerCase();
    if (game.status === "idle" && ["arrowleft", "arrowright", "arrowdown", "arrowup", "a", "d", "s", "w", "x", "z", " "].includes(key)) { start(); return; }
    if (key === "arrowleft" || key === "a") { event.preventDefault(); act(state => movePiece(state, -1), "move"); }
    else if (key === "arrowright" || key === "d") { event.preventDefault(); act(state => movePiece(state, 1), "move"); }
    else if (key === "arrowdown" || key === "s") { event.preventDefault(); act(state => softDrop(state), "move"); }
    else if ((key === "arrowup" || key === "w" || key === "x") && !event.repeat) { event.preventDefault(); act(state => rotatePiece(state, true), "rotate"); }
    else if (key === "z" && !event.repeat) { event.preventDefault(); act(state => rotatePiece(state, false), "rotate"); }
    else if (key === " " && !event.repeat) { event.preventDefault(); act(state => hardDrop(state), "drop"); }
    else if (key === "p" && !event.repeat) { event.preventDefault(); primary(); }
    else if (key === "r" && !event.repeat) { event.preventDefault(); restart(); }
    else if (key === "enter" && !event.repeat) { event.preventDefault(); primary(); }
  }

  function pointerDown(event: React.PointerEvent<HTMLCanvasElement>) { focusArea(); swipeRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY }; event.currentTarget.setPointerCapture(event.pointerId); }
  function pointerUp(event: React.PointerEvent<HTMLCanvasElement>) { const swipe = swipeRef.current; swipeRef.current = null; if (!swipe || swipe.id !== event.pointerId) return; const dx = event.clientX - swipe.x, dy = event.clientY - swipe.y; if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) act(state => rotatePiece(state, true), "rotate"); else if (Math.abs(dx) > Math.abs(dy)) act(state => movePiece(state, dx > 0 ? 1 : -1), "move"); else if (dy > 0) act(state => hardDrop(state), "drop"); }

  const primaryLabel = game.status === "running" ? l.pause : game.status === "paused" ? l.resume : game.status === "over" ? l.restart : l.start;
  const overlay = game.status === "running" ? null : game.status === "paused" ? { title: l.pausedTitle, body: l.pausedBody } : game.status === "over" ? { title: l.overTitle, body: l.overBody.replace("{score}", String(game.score)) } : { title: l.idleTitle, body: l.idleBody };
  const screenContent = <>
    <canvas ref={canvasRef} role="img" aria-label={l.boardLabel} data-testid="tetris-canvas" className="block size-full touch-none" onPointerDown={pointerDown} onPointerUp={pointerUp} onPointerCancel={() => { swipeRef.current = null; }} />
    <div className="absolute inset-x-0 top-0 z-20 flex h-10 items-center gap-3 border-b border-emerald-300/10 bg-[#06110d]/90 px-3 text-[#d9f8df] backdrop-blur-sm">
      <div className="flex items-baseline gap-1.5"><span className="font-mono text-[8px] font-bold uppercase tracking-[0.16em] text-emerald-200/50">{l.score}</span><strong data-testid="tetris-score" className="font-mono text-lg font-black tabular-nums text-[#a8ff7d]">{String(game.score).padStart(3, "0")}</strong></div>
      <div className="flex items-baseline gap-1.5 border-l border-white/10 pl-3"><span className="font-mono text-[8px] font-bold uppercase tracking-[0.16em] text-amber-100/45">{l.best}</span><strong className="font-mono text-lg font-black tabular-nums text-[#ffd477]">{String(Math.max(best, game.score)).padStart(3, "0")}</strong></div>
      <div className="ml-auto flex items-baseline gap-3 border-l border-white/10 pl-3 font-mono text-xs text-emerald-100/80"><span>{l.lines} <b>{game.lines}</b></span><span>{l.level} <b>{game.level}</b></span></div>
    </div>
    <div aria-hidden className="pointer-events-none absolute inset-0 z-10 bg-[repeating-linear-gradient(0deg,rgba(0,0,0,.18)_0_1px,transparent_1px_3px)] opacity-30" />
    {overlay ? <div role="status" className="absolute inset-x-0 top-10 bottom-12 z-20 grid place-items-center bg-[#03120ce0] p-2 text-center text-[#dbffc7]"><div className="max-w-sm"><p className="mb-1.5 hidden font-mono text-[9px] font-bold tracking-[0.28em] text-emerald-400 sm:block">STARRUDDER ARCADE</p><h2 className="font-mono text-xl font-black sm:text-3xl">{overlay.title}</h2><p className="mt-2 hidden text-sm leading-6 text-[#a5cfad] sm:block">{overlay.body}</p><Button className="mt-2 border border-[#d9ffbe] bg-[#b8ff83] text-[#082012] hover:bg-[#d0ffae] sm:mt-4" onClick={primary}><PlayIcon />{primaryLabel}</Button></div></div> : null}
    <div className="absolute inset-x-0 bottom-0 z-30 flex h-12 items-center gap-1.5 border-t border-white/10 bg-[#030c08]/92 px-2 text-[#d4e9d9] backdrop-blur-sm sm:gap-2 sm:px-3">
      <Button size="sm" className={game.status === "running" ? "border border-amber-200/20 bg-amber-400/12 text-amber-100" : "border border-emerald-200/20 bg-emerald-400/12 text-emerald-100"} onClick={primary}>{game.status === "running" ? <PauseIcon /> : <PlayIcon />}<span className="hidden sm:inline">{primaryLabel}</span></Button>
      <Button size="icon" aria-label={l.restart} className="border border-white/10 bg-white/5 text-[#d4e9d9]" onClick={restart}><RotateCcwIcon /></Button>
      <label className="flex h-7 items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-1.5"><GaugeIcon className="size-3.5 text-emerald-400" /><select aria-label={l.speed} value={speed} onChange={event => { const next = event.target.value as TetrisSpeed; speedRef.current = next; setSpeed(next); focusArea(); }} className="cursor-pointer bg-transparent text-[11px] font-semibold outline-none [color-scheme:dark]">{TETRIS_SPEEDS.map(item => <option key={item} value={item}>{l.speeds[item]}</option>)}</select></label>
      <div className="ml-auto flex items-center gap-1.5"><Button size="sm" aria-label={muted ? l.unmuteSound : l.muteSound} aria-pressed={!muted} className="border border-white/10 bg-white/5 text-[#d4e9d9]" onClick={toggleSound}>{muted ? <VolumeXIcon /> : <Volume2Icon />}<span className="hidden lg:inline">{l.sound}</span></Button>{fullscreenSupported ? <Button size="sm" className="border border-white/10 bg-white/5 text-[#d4e9d9]" onClick={() => void toggleFullscreen()}>{isFullscreen ? <Minimize2Icon /> : <Maximize2Icon />}<span className="hidden md:inline">{isFullscreen ? l.exitFullscreen : l.fullscreen}</span></Button> : null}</div>
    </div>
  </>;

  return <div ref={playAreaRef} tabIndex={0} onKeyDown={onKeyDown} data-testid="tetris-game" className="grid w-full min-w-0 gap-4 outline-none">
    <section aria-label={l.boardLabel} className="min-w-0 overflow-hidden rounded-2xl border border-[#173c29] bg-[#030b08] shadow-[0_16px_45px_rgba(13,56,37,.16)]"><div ref={screenRef} tabIndex={-1} className={isFullscreen ? "relative z-10 h-screen w-screen overflow-hidden bg-[#030b08] outline-none" : "relative aspect-[4/5] w-full overflow-hidden bg-[#061711] outline-none md:aspect-auto md:h-[clamp(360px,calc(100dvh_-_24.5rem),600px)]"}>{screenContent}</div></section>
    <section className="w-full min-w-0 rounded-2xl border bg-card px-4 py-3 shadow-sm"><h2 className="text-sm font-bold">{l.controlsTitle}</h2><ul className="mt-1.5 grid gap-1 text-[11px] leading-4 text-muted-foreground sm:grid-cols-2"><li>{l.keyboardHelp}</li><li>{l.touchHelp}</li><li>{l.scoringHelp}</li><li>{l.localOnly}</li></ul></section>
  </div>;
}
