"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent } from "react";
import { GaugeIcon, Maximize2Icon, Minimize2Icon, PauseIcon, PlayIcon, RotateCcwIcon, Volume2Icon, VolumeXIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Messages } from "@/lib/i18n";
import { BOARD_HEIGHT, BOARD_WIDTH, GAME_SPEEDS, createGame, gameInterval, stepGame, turnGame, type Direction, type GameState, type GameSpeed } from "../lib/game";

type Labels = Messages["snakeGame"];
type Speed = GameSpeed;
type Dimensions = { width: number; height: number };
type Particle = { x: number; y: number; start: number; vx: number; vy: number; tone: number };
type VisualEffects = { particles: Particle[]; flashAt: number; flash: [number, number, number] };

const BEST_KEY = "starrudder-snake-best";
const BEST_EVENT = "starrudder-snake-best-change";
const HUD_HEIGHT = 40;
const CONTROLS_HEIGHT = 48;

function readBest() {
  try {
    const value = Number.parseInt(localStorage.getItem(BEST_KEY) ?? "0", 10);
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

function subscribeBest(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(BEST_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(BEST_EVENT, onChange);
  };
}

function subscribeFullscreen(onChange: () => void) {
  document.addEventListener("fullscreenchange", onChange);
  return () => document.removeEventListener("fullscreenchange", onChange);
}

function subscribeNever() {
  return () => {};
}

function drawBoard(context: CanvasRenderingContext2D, dimensions: Dimensions, game: GameState, effects: VisualEffects, now: number) {
  const { width, height } = dimensions;
  if (width <= 0 || height <= 0) return;
  const playHeight = Math.max(1, height - HUD_HEIGHT - CONTROLS_HEIGHT);
  const cell = Math.min(width / BOARD_WIDTH, playHeight / BOARD_HEIGHT);
  const boardWidth = cell * BOARD_WIDTH;
  const boardHeight = cell * BOARD_HEIGHT;
  const offsetX = (width - boardWidth) / 2;
  const offsetY = HUD_HEIGHT + (playHeight - boardHeight) / 2;
  context.clearRect(0, 0, width, height);
  context.fillStyle = "#020906";
  context.fillRect(0, 0, width, height);
  context.fillStyle = "#081b13";
  context.fillRect(offsetX, offsetY, boardWidth, boardHeight);

  context.strokeStyle = "rgba(132, 255, 170, 0.1)";
  context.lineWidth = 1;
  context.beginPath();
  for (let index = 1; index < BOARD_WIDTH; index += 1) {
    const x = Math.round(offsetX + index * cell) + 0.5;
    context.moveTo(x, offsetY);
    context.lineTo(x, offsetY + boardHeight);
  }
  for (let index = 1; index < BOARD_HEIGHT; index += 1) {
    const y = Math.round(offsetY + index * cell) + 0.5;
    context.moveTo(offsetX, y);
    context.lineTo(offsetX + boardWidth, y);
  }
  context.stroke();
  context.save();
  context.strokeStyle = "rgba(164, 255, 187, 0.62)";
  context.lineWidth = 2;
  context.shadowColor = "rgba(105, 255, 142, 0.35)";
  context.shadowBlur = 8;
  context.strokeRect(offsetX + 1, offsetY + 1, boardWidth - 2, boardHeight - 2);
  context.restore();

  if (game.food) {
    const pulse = 1 + Math.sin(now / 150) * 0.06;
    const size = cell * 0.58 * pulse;
    const centerX = offsetX + (game.food.x + 0.5) * cell;
    const centerY = offsetY + (game.food.y + 0.5) * cell;
    context.save();
    context.translate(centerX, centerY);
    context.rotate(Math.PI / 4);
    context.shadowColor = "#ff604f";
    context.shadowBlur = cell * 0.55;
    context.fillStyle = "#ff6b57";
    context.fillRect(-size / 2, -size / 2, size, size);
    context.shadowBlur = 0;
    context.fillStyle = "#ffd27a";
    context.fillRect(-size * 0.28, -size * 0.28, size * 0.2, size * 0.2);
    context.restore();
  }

  const inset = Math.max(1.25, cell * 0.09);
  for (let index = game.snake.length - 1; index >= 0; index -= 1) {
    const point = game.snake[index];
    const x = offsetX + point.x * cell + inset;
    const y = offsetY + point.y * cell + inset;
    const size = cell - inset * 2;
    if (index === 0) {
      context.fillStyle = "#c8ff8b";
      context.shadowColor = "rgba(139, 255, 145, 0.8)";
      context.shadowBlur = cell * 0.5;
    } else {
      const depth = Math.min(1, index / Math.max(8, game.snake.length));
      context.fillStyle = `rgb(${Math.round(124 - depth * 42)}, ${Math.round(242 - depth * 54)}, ${Math.round(132 - depth * 21)})`;
      context.shadowBlur = 0;
    }
    context.fillRect(x, y, size, size);
    context.shadowBlur = 0;
    context.fillStyle = index === 0 ? "rgba(255,255,255,.5)" : "rgba(255,255,255,.12)";
    context.fillRect(x + size * 0.14, y + size * 0.14, size * 0.42, Math.max(1.5, size * 0.13));
  }

  const head = game.snake[0];
  if (head) {
    const direction = game.queue[0] ?? game.direction;
    const eye = Math.max(2, cell * 0.11);
    const positions = direction === "up" ? [[0.3, 0.23], [0.7, 0.23]] :
      direction === "down" ? [[0.3, 0.77], [0.7, 0.77]] :
      direction === "left" ? [[0.23, 0.3], [0.23, 0.7]] : [[0.77, 0.3], [0.77, 0.7]];
    context.fillStyle = "#061711";
    for (const [fx, fy] of positions) {
      context.fillRect(offsetX + head.x * cell + fx * cell - eye / 2, offsetY + head.y * cell + fy * cell - eye / 2, eye, eye);
    }
  }

  for (const particle of effects.particles) {
    const age = now - particle.start;
    if (age < 0 || age > 420) continue;
    const progress = age / 420;
    const size = Math.max(1.5, cell * 0.18 * (1 - progress));
    context.globalAlpha = 1 - progress;
    context.fillStyle = particle.tone > 0.5 ? "#ffd27a" : "#ff6b57";
    context.fillRect(offsetX + (particle.x + particle.vx * age) * cell, offsetY + (particle.y + particle.vy * age) * cell, size, size);
  }
  context.globalAlpha = 1;

  const flashAge = now - effects.flashAt;
  if (flashAge >= 0 && flashAge < 130) {
    context.fillStyle = `rgba(${effects.flash[0]},${effects.flash[1]},${effects.flash[2]},${(1 - flashAge / 130) * 0.16})`;
    context.fillRect(offsetX, offsetY, boardWidth, boardHeight);
  }
}

export function SnakeGameTool({ labels: l }: { labels: Labels }) {
  const [game, setGame] = useState<GameState>(() => createGame());
  const [speed, setSpeed] = useState<Speed>("relaxed");
  const [muted, setMuted] = useState(false);
  const [sessionBest, setSessionBest] = useState(0);
  const storedBest = useSyncExternalStore(subscribeBest, readBest, () => 0);
  const isFullscreen = useSyncExternalStore(subscribeFullscreen, () => Boolean(document.fullscreenElement), () => false);
  const fullscreenSupported = useSyncExternalStore(subscribeNever, () => Boolean(document.fullscreenEnabled), () => false);
  const best = Math.max(storedBest, sessionBest);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playAreaRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const dimensionsRef = useRef<Dimensions>({ width: 0, height: 0 });
  const gameRef = useRef(game);
  const bestRef = useRef(best);
  const mutedRef = useRef(false);
  const audioRef = useRef<AudioContext | null>(null);
  const effectsRef = useRef<VisualEffects>({ particles: [], flashAt: -1, flash: [134, 255, 127] });
  const renderRef = useRef<() => void>(() => {});
  const swipeRef = useRef<{ pointerId: number; x: number; y: number } | null>(null);

  const interval = gameInterval(game.eaten, speed);

  useEffect(() => {
    gameRef.current = game;
  }, [game]);

  useEffect(() => {
    bestRef.current = best;
  }, [best]);

  const recordBest = useCallback((score: number) => {
    if (score <= bestRef.current) return;
    bestRef.current = score;
    setSessionBest(score);
    try {
      localStorage.setItem(BEST_KEY, String(score));
      window.dispatchEvent(new Event(BEST_EVENT));
    } catch { /* The session high score still updates if storage is unavailable. */ }
  }, []);

  const playSound = useCallback((kind: "start" | "resume" | "pause" | "eat" | "over" | "win") => {
    if (mutedRef.current || typeof window === "undefined") return;
    let audio = audioRef.current;
    if (!audio) {
      audio = new AudioContext();
      audioRef.current = audio;
    }
    if (audio.state === "suspended") void audio.resume();
    const now = audio.currentTime;
    const tone = (frequency: number, offset: number, duration: number, wave: OscillatorType = "square", volume = 0.035) => {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = wave;
      oscillator.frequency.setValueAtTime(frequency, now + offset);
      gain.gain.setValueAtTime(volume, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + duration);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start(now + offset);
      oscillator.stop(now + offset + duration);
    };
    if (kind === "start") { tone(330, 0, 0.07); tone(494, 0.07, 0.09, "square", 0.04); }
    else if (kind === "resume") tone(440, 0, 0.07, "triangle", 0.03);
    else if (kind === "pause") tone(220, 0, 0.09, "triangle", 0.03);
    else if (kind === "eat") { tone(880, 0, 0.055); tone(1175, 0.045, 0.08, "square", 0.03); }
    else if (kind === "over") { tone(330, 0, 0.11, "sawtooth", 0.028); tone(247, 0.1, 0.13, "sawtooth", 0.026); tone(165, 0.22, 0.2, "sawtooth", 0.024); }
    else { tone(523, 0, 0.08, "triangle", 0.03); tone(659, 0.08, 0.08, "triangle", 0.03); tone(784, 0.16, 0.1, "triangle", 0.035); tone(1047, 0.25, 0.18, "triangle", 0.04); }
  }, []);

  const spawnBurst = useCallback((x: number, y: number, flash: [number, number, number]) => {
    const now = performance.now();
    const effects = effectsRef.current;
    effects.particles = effects.particles.filter(particle => now - particle.start < 420);
    for (let index = 0; index < 12; index += 1) {
      const angle = (index / 12) * Math.PI * 2 + Math.random() * 0.4;
      const speed = 0.0025 + Math.random() * 0.003;
      effects.particles.push({ x, y, start: now, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, tone: Math.random() });
    }
    effects.flashAt = now;
    effects.flash = flash;
  }, []);

  useEffect(() => () => { void audioRef.current?.close(); }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) return;

    const current = () => {
      const { width, height } = dimensionsRef.current;
      drawBoard(context, { width, height }, gameRef.current, effectsRef.current, performance.now());
    };
    renderRef.current = current;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.round(rect.width * dpr));
      const height = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      dimensionsRef.current = { width: rect.width, height: rect.height };
      current();
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    return () => {
      observer.disconnect();
      renderRef.current = () => {};
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d", { alpha: false });
    if (!context) return;
    renderRef.current = () => {
      const { width, height } = dimensionsRef.current;
      drawBoard(context, { width, height }, game, effectsRef.current, performance.now());
    };
    renderRef.current();
    if (game.status !== "running") return;

    let frame = 0;
    let last = performance.now();
    let accumulator = 0;
    let lastPaint = 0;
    const loop = (now: number) => {
      accumulator += Math.min(100, now - last);
      last = now;
      if (accumulator >= interval) {
        accumulator %= interval;
        const previous = gameRef.current;
        const next = stepGame(previous);
        if (next !== previous) {
          if (next.score > previous.score && previous.food) {
            spawnBurst(previous.food.x + 0.5, previous.food.y + 0.5, [255, 198, 105]);
            playSound(next.status === "won" ? "win" : "eat");
          } else if (previous.status === "running" && next.status === "over") {
            const head = previous.snake[0];
            spawnBurst(head.x + 0.5, head.y + 0.5, [255, 91, 78]);
            playSound("over");
          }
          gameRef.current = next;
          recordBest(next.score);
          setGame(next);
        }
        return;
      }
      if (now - lastPaint >= 33) {
        lastPaint = now;
        const { width, height } = dimensionsRef.current;
        drawBoard(context, { width, height }, gameRef.current, effectsRef.current, now);
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [game, interval, playSound, recordBest, spawnBurst]);

  function focusPlayArea() {
    (document.fullscreenElement ? screenRef.current : playAreaRef.current)?.focus({ preventScroll: true });
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else {
        await screenRef.current?.requestFullscreen();
        screenRef.current?.focus({ preventScroll: true });
      }
    } catch { /* Fullscreen can be denied by browser or device policy. */ }
  }

  function steer(direction: Direction) {
    if (game.status === "idle") playSound("start");
    setGame(current => turnGame(current.status === "idle" ? { ...current, status: "running" } : current, direction));
    focusPlayArea();
  }

  function start() {
    effectsRef.current.particles = [];
    effectsRef.current.flashAt = -1;
    playSound(game.status === "paused" ? "resume" : "start");
    setGame(current => current.status === "over" || current.status === "won"
      ? { ...createGame({ wrap: current.wrap }), status: "running" }
      : { ...current, status: "running" });
    focusPlayArea();
  }

  function primaryAction() {
    if (game.status === "running") {
      playSound("pause");
      setGame(current => ({ ...current, status: "paused" }));
    }
    else if (game.status === "paused" || game.status === "idle" || game.status === "over" || game.status === "won") start();
    focusPlayArea();
  }

  function restart() {
    effectsRef.current.particles = [];
    effectsRef.current.flashAt = -1;
    playSound("start");
    setGame(current => ({ ...createGame({ wrap: current.wrap }), status: "running" }));
    focusPlayArea();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement;
    const tag = target.tagName;
    if (["INPUT", "SELECT", "TEXTAREA"].includes(tag)) return;
    if ((event.key === " " || event.key === "Enter") && tag === "BUTTON") return;
    const key = event.key.toLowerCase();
    const direction = key === "arrowup" || key === "w" ? "up" :
      key === "arrowdown" || key === "s" ? "down" :
      key === "arrowleft" || key === "a" ? "left" :
      key === "arrowright" || key === "d" ? "right" : null;
    if (direction) {
      event.preventDefault();
      steer(direction);
      return;
    }
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      primaryAction();
    } else if (key === "p") {
      event.preventDefault();
      if (game.status === "running" || game.status === "paused") primaryAction();
    } else if (key === "r") {
      event.preventDefault();
      restart();
    }
  }

  function toggleSound() {
    const next = !muted;
    mutedRef.current = next;
    setMuted(next);
    if (!next) playSound("resume");
  }

  function pointerDown(event: PointerEvent<HTMLCanvasElement>) {
    focusPlayArea();
    swipeRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function pointerUp(event: PointerEvent<HTMLCanvasElement>) {
    const swipe = swipeRef.current;
    swipeRef.current = null;
    if (!swipe || swipe.pointerId !== event.pointerId) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    steer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
  }

  const primaryLabel = game.status === "running" ? l.pause : game.status === "paused" ? l.resume :
    game.status === "over" || game.status === "won" ? l.restart : l.start;
  const overlay = game.status === "running" ? null : game.status === "paused"
    ? { title: l.pausedTitle, body: l.pausedBody }
    : game.status === "over" ? { title: l.overTitle, body: l.overBody.replace("{score}", String(game.score)) }
      : game.status === "won" ? { title: l.wonTitle, body: l.wonBody }
        : { title: l.idleTitle, body: l.idleBody };

  const screenContent = (
    <>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={l.boardLabel}
        data-testid="snake-canvas"
        className="block size-full touch-none"
        onPointerDown={pointerDown}
        onPointerUp={pointerUp}
        onPointerCancel={() => { swipeRef.current = null; }}
      />
      <div className="absolute inset-x-0 top-0 z-20 flex h-10 items-center gap-3 border-b border-emerald-300/10 bg-[#06110d]/90 px-3 text-[#d9f8df] backdrop-blur-sm">
        <div className="flex items-baseline gap-1.5">
          <span className="font-mono text-[8px] font-bold uppercase tracking-[0.18em] text-emerald-200/50">{l.score}</span>
          <strong data-testid="snake-score" className="font-mono text-lg font-black tabular-nums text-[#a8ff7d] [text-shadow:0_0_12px_rgba(120,255,125,.42)]">{String(game.score).padStart(3, "0")}</strong>
        </div>
        <div className="flex items-baseline gap-1.5 border-l border-white/10 pl-3">
          <span className="font-mono text-[8px] font-bold uppercase tracking-[0.18em] text-amber-100/45">{l.best}</span>
          <strong data-testid="snake-best" className="font-mono text-lg font-black tabular-nums text-[#ffd477] [text-shadow:0_0_12px_rgba(255,201,96,.28)]">{String(Math.max(best, game.score)).padStart(3, "0")}</strong>
        </div>
        <span className="ml-auto font-mono text-[8px] font-bold tracking-[0.18em] text-emerald-200/30">SNAKE · 40×22</span>
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-0 z-10 bg-[repeating-linear-gradient(0deg,rgba(0,0,0,.2)_0_1px,transparent_1px_3px)] opacity-35" />
      {overlay ? (
        <div role="status" className="absolute inset-x-0 top-10 bottom-12 z-20 grid place-items-center bg-[#03120ce0] p-2 text-center text-[#dbffc7] sm:p-4">
          <div className="max-w-sm">
            <p className="mb-1.5 hidden font-mono text-[9px] font-bold tracking-[0.28em] text-emerald-400 sm:block">STARRUDDER ARCADE</p>
            <h2 className="font-mono text-xl font-black tracking-tight sm:text-3xl">{overlay.title}</h2>
            <p className="mx-auto mt-2 hidden max-w-xs text-sm leading-6 text-[#a5cfad] sm:block">{overlay.body}</p>
            <Button className="mt-2 border border-[#d9ffbe] bg-[#b8ff83] text-[#082012] shadow-[0_0_28px_rgba(134,255,127,.28)] hover:bg-[#d0ffae] sm:mt-4" onClick={primaryAction}>
              <PlayIcon />{primaryLabel}
            </Button>
          </div>
        </div>
      ) : null}
      <div className="absolute inset-x-0 bottom-0 z-30 flex h-12 items-center gap-1.5 border-t border-white/10 bg-[#030c08]/92 px-2 text-[#d4e9d9] backdrop-blur-sm sm:gap-2 sm:px-3">
        <Button size="sm" className={game.status === "running" ? "border border-amber-200/20 bg-amber-400/12 text-amber-100 hover:bg-amber-400/20" : "border border-emerald-200/20 bg-emerald-400/12 text-emerald-100 hover:bg-emerald-400/20"} onClick={primaryAction}>
          {game.status === "running" ? <PauseIcon /> : <PlayIcon />}<span className="hidden sm:inline">{primaryLabel}</span>
        </Button>
        <Button size="icon" aria-label={l.restart} className="border border-white/10 bg-white/5 text-[#d4e9d9] hover:bg-white/10" onClick={restart}><RotateCcwIcon /></Button>

        <label className="flex h-7 items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-1.5 text-[11px] text-[#b8d3be]">
          <GaugeIcon className="size-3.5 text-emerald-400" aria-hidden />
          <select
            aria-label={l.speed}
            value={speed}
            onChange={event => setSpeed(event.target.value as Speed)}
            className="cursor-pointer bg-transparent pr-0.5 text-[11px] font-semibold outline-none [color-scheme:dark]"
          >
            {GAME_SPEEDS.map(item => <option key={item} value={item}>{l.speeds[item]}</option>)}
          </select>
        </label>

        <label className="flex h-7 cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2 text-[11px] font-semibold text-[#b8d3be]" title={l.wrapHint}>
          <input type="checkbox" className="size-3.5 accent-emerald-400" checked={game.wrap} onChange={event => setGame(current => ({ ...current, wrap: event.target.checked }))} />
          <span>{l.wrapMode}</span>
        </label>

        <div className="ml-auto flex items-center gap-1.5">
          <Button size="sm" aria-label={muted ? l.unmuteSound : l.muteSound} aria-pressed={!muted} className="border border-white/10 bg-white/5 text-[#d4e9d9] hover:bg-white/10" onClick={toggleSound}>
            {muted ? <VolumeXIcon /> : <Volume2Icon />}<span className="hidden lg:inline">{l.sound}</span>
          </Button>
          {fullscreenSupported ? (
            <Button size="sm" className="border border-white/10 bg-white/5 text-[#d4e9d9] hover:bg-white/10" onClick={() => void toggleFullscreen()}>
              {isFullscreen ? <Minimize2Icon /> : <Maximize2Icon />}<span className="hidden md:inline">{isFullscreen ? l.exitFullscreen : l.fullscreen}</span>
            </Button>
          ) : null}
        </div>
      </div>
    </>
  );

  return (
    <div
      ref={playAreaRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      data-testid="snake-game"
      className="grid w-full min-w-0 gap-4 outline-none"
    >
      <section aria-label={l.boardLabel} className="min-w-0 overflow-hidden rounded-2xl border border-[#173c29] bg-[#030b08] shadow-[0_16px_45px_rgba(13,56,37,.16)]">
        <div
          ref={screenRef}
          tabIndex={-1}
          className={isFullscreen
            ? "relative z-10 flex h-screen w-screen items-center justify-center overflow-hidden bg-[#030b08] outline-none"
            : "relative aspect-video w-full overflow-hidden bg-[#061711] outline-none md:aspect-auto md:h-[clamp(320px,calc(100dvh_-_24.5rem),600px)]"}
        >
          {screenContent}
        </div>
      </section>

      <section className="w-full min-w-0 rounded-2xl border bg-card px-4 py-3 shadow-sm">
        <h2 className="text-sm font-bold">{l.controlsTitle}</h2>
        <ul className="mt-1.5 grid gap-1 text-[11px] leading-4 text-muted-foreground sm:grid-cols-2">
          <li>{l.keyboardHelp}</li>
          <li>{l.touchHelp}</li>
          <li>{l.wrapHint}</li>
          <li>{l.localOnly}</li>
        </ul>
      </section>
    </div>
  );
}
