"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2Icon, ClockIcon, PauseIcon, PlayIcon, RotateCcwIcon, SkipForwardIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Messages } from "@/lib/i18n";
import { active, initial, left, modes, restore, update, type Action } from "../lib/timer";
import { TimerSettings } from "./timer-settings";

const key = "pomodoro:timer";
const colors = { focus: "#E85D5D", short: "#2FA889", long: "#4285D4" };

function chime(audio: AudioContext) {
  const tone = audio.createOscillator();
  const gain = audio.createGain();
  tone.frequency.value = 740;
  gain.gain.value = 0.16;
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 1);
  tone.connect(gain).connect(audio.destination);
  tone.start();
  tone.stop(audio.currentTime + 1);
}

export function PomodoroTimerTool({ labels }: { labels: Messages["pomodoroTimer"] }) {
  const [timer, setTimer] = useState(initial);
  const [now, setNow] = useState(0);
  const [offline, setOffline] = useState(false);
  const memory = useRef(initial);
  const localOnly = useRef(false);
  const audio = useRef<AudioContext | null>(null);

  const dispatch = useCallback((action: Action) => {
    function apply() {
      const time = Date.now();
      let previous = memory.current;
      if (!localOnly.current) {
        try {
          previous = restore(localStorage.getItem(key));
        } catch {
          localOnly.current = true;
        }
      }
      const next = update(previous, action, time);
      if (next !== previous && !localOnly.current) {
        try {
          localStorage.setItem(key, JSON.stringify(next));
        } catch {
          localOnly.current = true;
        }
      }
      memory.current = next;
      setOffline(localOnly.current);
      setTimer(next);
      setNow(time);
      if (previous.end && previous.end <= time && previous.settings.sound && audio.current?.state === "running") {
        chime(audio.current);
      }
    }
    // Serialize read-modify-write across tabs, including simultaneous expiry.
    if (navigator.locks && !localOnly.current) void navigator.locks.request(key, apply);
    else apply();
  }, []);

  useEffect(() => {
    const sync = () => dispatch("sync");
    const changed = (event: StorageEvent) => {
      if (event.key === key || event.key === null) sync();
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("focus", sync);
    window.addEventListener("storage", changed);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("focus", sync);
      window.removeEventListener("storage", changed);
      void audio.current?.close();
      audio.current = null;
    };
  }, [dispatch]);

  const { mode, settings, end, round, completed } = timer;
  useEffect(() => {
    const id = window.setInterval(() => {
      const time = Date.now();
      if (end && time >= end) dispatch("sync");
      else setNow(time);
    }, end ? 250 : 1000);
    return () => clearInterval(id);
  }, [dispatch, end]);

  const remaining = left(timer, now);
  const seconds = Math.ceil(remaining / 1000);
  const clock = [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, "0")).join(":");
  const title = end ? `(${clock}) ${labels[mode]} · ${labels.title}` : "";
  useEffect(() => {
    if (!title) return;
    const original = document.title;
    document.title = title;
    return () => { if (document.title === title) document.title = original; };
  }, [title]);

  function enableSound() {
    try {
      audio.current ??= new AudioContext();
      void audio.current.resume().catch(() => {});
    } catch {
      // Visual alerts remain available without Web Audio.
    }
  }

  const today = timer.day === new Date(now).toDateString();
  const minutes = today ? timer.minutes : 0;
  const color = colors[mode];
  const status = completed ? `${labels[completed]} ${labels.done}` :
    end ? labels[mode] : active(timer) ? labels.paused : labels.ready;

  return (
    <section aria-label={labels.title} className="mx-auto grid w-full max-w-2xl gap-4">
      <div className="relative flex flex-col items-center gap-5 rounded-3xl border bg-card px-2 py-6 shadow-sm sm:gap-6">
        <div className="absolute top-2 right-2 sm:top-5 sm:right-5">
          <TimerSettings labels={labels} settings={settings} save={value => {
            if (value.sound) enableSound();
            dispatch(value);
          }} />
        </div>
        <div className="mt-6 flex rounded-full bg-muted p-1 sm:mt-0">
          {modes.map(m => (
            <Button key={m} variant="ghost" aria-pressed={m === mode} data-testid={`pom-${m}`}
              className="rounded-full px-2 text-xs aria-pressed:bg-card aria-pressed:shadow-sm sm:px-4 sm:text-sm"
              onClick={() => {
                if (m !== mode && (!active(timer) || window.confirm(labels.confirm))) dispatch(m);
              }}>{labels[m]}</Button>
          ))}
        </div>
        <div className="relative grid aspect-square w-[min(70vw,18rem)] place-items-center rounded-full"
          style={{ background: `radial-gradient(circle, ${color}12, transparent 72%)` }}>
          <svg viewBox="0 0 120 120" aria-hidden className="absolute inset-0 size-full -rotate-90 fill-none stroke-[4]">
            <circle cx="60" cy="60" r="56" className="stroke-muted" />
            <circle cx="60" cy="60" r="56" pathLength="1" stroke={color} strokeLinecap="round"
              strokeDasharray="1" strokeDashoffset={1 - remaining / (timer.duration * 60000)}
              className="motion-safe:transition-all motion-safe:duration-300" />
          </svg>
          <div className="text-center">
            <div role="timer" data-testid="pom-time" className="text-[clamp(2.5rem,14vw,4.25rem)] leading-tight font-semibold tracking-tight tabular-nums">{clock}</div>
            <p role="status" className="mt-1 text-sm font-medium text-muted-foreground">{status}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon-lg" title={labels.reset} aria-label={labels.reset} data-testid="pom-reset"
            onClick={() => dispatch("reset")}><RotateCcwIcon className="size-5" /></Button>
          <Button className="h-12 min-w-36 rounded-full text-base text-white hover:brightness-95"
            style={{ backgroundColor: `color-mix(in srgb, ${color} 74%, black)` }}
            data-testid="pom-toggle" onClick={() => {
              if (!end && settings.sound) enableSound();
              dispatch("toggle");
            }}>
            {end ? <PauseIcon /> : <PlayIcon />}
            {end ? labels.pause : active(timer) ? labels.resume : labels.start}
          </Button>
          <Button variant="ghost" size="icon-lg" title={labels.skip} aria-label={labels.skip} data-testid="pom-skip"
            onClick={() => dispatch("skip")}><SkipForwardIcon className="size-5" /></Button>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 text-sm text-muted-foreground">
          <span className="flex gap-1.5" aria-hidden>
            {Array.from({ length: settings.interval }, (_, i) =>
              <span key={i} className="size-2 rounded-full bg-border" style={{ backgroundColor: i < round ? colors.focus : undefined }} />)}
          </span>
          {labels.round} {round} / {settings.interval}
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border bg-card p-4 sm:px-6">
          <dt className="flex items-center gap-2 text-sm text-muted-foreground"><CheckCircle2Icon className="size-4" />{labels.count}</dt>
          <dd data-testid="pom-count" className="mt-2 text-xl font-semibold">{today ? timer.count : 0}</dd>
        </div>
        <div className="rounded-2xl border bg-card p-4 sm:px-6">
          <dt className="flex items-center gap-2 text-sm text-muted-foreground"><ClockIcon className="size-4" />{labels.total}</dt>
          <dd className="mt-2 text-xl font-semibold">{minutes >= 60 && `${Math.floor(minutes / 60)} ${labels.hour} `}{minutes % 60} {labels.min}</dd>
        </div>
      </dl>
      {offline && <p role="status">{labels.offline}</p>}
    </section>
  );
}
