import type { Messages } from "@/lib/i18n";
import type { Snapshot } from "./detect";

export type Labels = Messages["systemInformation"];
export type Section = { title: string; rows: [string, string][] };

export function report({ sections }: Snapshot, labels: Labels) {
  const groups: Section[] = Object.entries(sections).map(([id, values]) => ({
    title: labels[id as keyof Snapshot["sections"]],
    rows: Object.entries(values).map(([key, value]) => [
      String(labels[key as keyof Labels] ?? key),
      typeof value === "boolean" ? (value ? labels.yes : labels.no) :
        value == null || value === "" ? labels.missing : String(value),
    ]),
  }));
  const { system, cpu, gpu, display, memory, browser } = sections;
  const summary: Section = {
    title: labels.title,
    rows: [
      [labels.os, [system.os, cpu.arch, cpu.bits && cpu.bits + "-bit"].filter(Boolean).join(" · ") || labels.missing],
      [labels.threads, String(cpu.threads ?? labels.missing)],
      [labels.gpu, gpu.renderer || gpu.adapter || labels.missing],
      [labels.ram, memory.ram || labels.missing],
      [labels.screen, display.screen || labels.missing],
      [labels.name, browser.name || labels.missing],
    ],
  };
  return { groups, summary };
}

export function textReport(groups: Section[], labels: Labels, stamp: string) {
  return [labels.title + " · " + stamp, ...groups.map(group =>
    [group.title, ...group.rows.map(([name, value]) => name + ": " + value)].join("\n")
  ), labels.limit, "StarRudder · starrudder.cc"].join("\n\n");
}

export function drawReport(canvas: HTMLCanvasElement, groups: Section[], labels: Labels, stamp: string, dark: boolean) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Canvas unavailable");
  const ink = dark ? "#f0f6fc" : "#152d42";
  const muted = dark ? "#b2c6d6" : "#466277";
  const accent = dark ? "#68dfce" : "#006d67";
  const bg = dark ? "#0e1b2a" : "#eff5f8";
  const card = dark ? "#182b40" : "#ffffff";
  const font = (size: number, weight = 500) => weight + " " + size + 'px system-ui, "Microsoft YaHei", sans-serif';
  function lines(value: string, width: number, style: string) {
    ctx!.font = style;
    const result = [];
    let line = "";
    for (const char of value) {
      if (ctx!.measureText(line + char).width > width) {
        result.push(line);
        line = "";
      }
      line += char;
    }
    result.push(line);
    return result;
  }
  const sections = groups.map(group => ({
    title: group.title,
    rows: group.rows.map(([name, value]) => {
      const left = lines(name, 370, font(27));
      const right = lines(value, 632, font(29, 600));
      return { left, right, height: Math.max(left.length, right.length) * 42 + 36 };
    }),
  }));
  const note = lines(labels.limit, 1080, font(24));
  canvas.width = 1200;
  canvas.height = 340 + note.length * 36 + sections.reduce((sum, s) =>
    sum + 120 + s.rows.reduce((h, row) => h + row.height, 0), 0);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  function print(value: string, x: number, y: number, style: string, color: string) {
    ctx!.fillStyle = color;
    ctx!.font = style;
    ctx!.fillText(value, x, y);
  }
  print("✦  StarRudder", 60, 80, font(32, 700), accent);
  print(stamp, 700, 80, font(26), muted);
  print(labels.title, 60, 164, font(60, 700), ink);
  let y = 206;
  for (const section of sections) {
    const height = 90 + section.rows.reduce((h, row) => h + row.height, 0);
    ctx.fillStyle = card;
    ctx.beginPath();
    ctx.roundRect(56, y, 1088, height, 28);
    ctx.fill();
    print(groups.length === 1 ? labels.card : section.title, 92, y + 56, font(32, 700), accent);
    y += 78;
    for (const row of section.rows) {
      ctx.fillStyle = bg;
      ctx.fillRect(92, y, 1016, 2);
      row.left.forEach((line, i) => print(line, 92, y + 48 + i * 42, font(27), muted));
      row.right.forEach((line, i) => print(line, 478, y + 48 + i * 42, font(29, 600), ink));
      y += row.height;
    }
    y += 42;
  }
  note.forEach((line, i) => print(line, 60, y + 18 + i * 36, font(24), muted));
  print("starrudder.cc", 60, canvas.height - 54, font(27, 700), accent);
}
