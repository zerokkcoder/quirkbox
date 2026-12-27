import assert from "node:assert/strict";
import test from "node:test";
import { effects, ranges } from "../src/features/effects/catalog.ts";
import { snowfall } from "../src/features/effects/snow.ts";
import { mount } from "../src/features/effects/runtime.ts";

test("mount replaces only its own layer, pauses and reduces load under 25 fps", t => {
  const frames = new Map();
  const layers = new Set();
  const host = { clientWidth: 400, clientHeight: 200, append: canvas => layers.add(canvas) };
  let id = 0;
  const browser = {
    window: new EventTarget(),
    document: Object.assign(new EventTarget(), {
      createElement: () => ({
        style: {}, setAttribute() {}, remove() { layers.delete(this); },
        getContext: () => ({ scale() {}, clearRect() {} }),
      }),
    }),
    devicePixelRatio: 3,
    ResizeObserver: class { observe() {} disconnect() {} },
    matchMedia: () => ({ matches: false }),
    requestAnimationFrame: callback => { frames.set(++id, callback); return id; },
    cancelAnimationFrame: key => frames.delete(key),
  };
  for (const [name, value] of Object.entries(browser)) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, name);
    t.after(() => descriptor ? Object.defineProperty(globalThis, name, descriptor) : delete globalThis[name]);
    globalThis[name] = value;
  }
  const settings = effects[0].defaults;
  let density;
  const draw = (_ctx, _w, _h, _dt, options) => { density = options.density; };
  const old = mount(host, draw, settings);
  const current = mount(host, draw, settings);
  const other = mount({ ...host }, draw, settings);
  old.destroy();
  old.pause(false);
  assert.equal(layers.size, 2);
  assert.equal(frames.size, 2);
  other.destroy();
  const [canvas] = layers;
  assert.equal(canvas.width, 800);
  for (let now = 50; now <= 2050; now += 50) {
    const [[key, tick]] = frames;
    frames.delete(key);
    tick(now);
  }
  assert.equal(canvas.width, 400);
  assert.equal(density, settings.density / 2);
  current.pause();
  current.update({ ...settings, density: 11 });
  assert.equal(density, 6);
  assert.equal(frames.size, 0);
  current.pause(false);
  document.hidden = true;
  document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(frames.size, 0);
  document.hidden = false;
  document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(frames.size, 1);
  current.destroy();
  assert.equal(frames.size, 0);
  assert.equal(layers.size, 0);
});

test("snow is reproducible, moves over time and caps the particle count", () => {
  const settings = effects.find(item => item.slug === "snow").defaults;
  const draw = snowfall();
  function frame(seconds, changes = {}) {
    const dots = [];
    const ctx = { beginPath() {}, fill() {}, arc(x, y, r) { dots.push([x, y, r, this.fillStyle, this.globalAlpha]); } };
    draw(ctx, 360, 200, seconds, { ...settings, ...changes });
    return dots;
  }
  const start = frame(0);
  assert.equal(start.length, settings.density);
  assert.deepEqual(frame(0), start);
  assert.notDeepEqual(frame(0.03), start);
  assert.notDeepEqual(frame(0, { seed: 0 }), start);
  assert.deepEqual(frame(0), start);
  assert.equal(frame(0, { density: 100000 }).length, ranges.density[1]);
});

test("effects have unique routes, localized names and valid defaults", () => {
  assert.equal(new Set(effects.map(item => item.slug)).size, effects.length);
  assert.equal(effects.filter(item => item.tier === "free").length, 4);
  assert.equal(effects.filter(item => item.tier === "pro").length, 2);
  for (const { slug, name, defaults, preview, version } of effects) {
    assert.match(slug, /^[a-z]+(?:-[a-z]+)*$/);
    assert.match(version, /^\d+\.\d+\.\d+$/);
    assert.ok(name.en.trim() && name.zh.trim());
    for (const color of [defaults.color, preview]) assert.match(color, /^#[a-f0-9]{6}$/i);
    for (const [key, [min, max]] of Object.entries(ranges)) {
      assert.ok(Number.isInteger(defaults[key]) && defaults[key] >= min && defaults[key] <= max, slug + "." + key);
    }
  }
});
