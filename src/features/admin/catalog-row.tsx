import dynamic from "next/dynamic";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ChevronDown, Droplets, Flower2, PartyPopper, Snowflake, Sparkles, Sun } from "lucide-react";
import { ranges } from "@/features/effects/catalog";
import type { records } from "./records";

type Row = Awaited<ReturnType<typeof records>>["rows"][number];
const icons = { snow: Snowflake, "cherry-blossoms": Flower2, confetti: PartyPopper, "star-trail": Sparkles, fireworks: Sun, "glass-rain": Droplets };
const fields = { density: "密度", speed: "速度", size: "尺寸", opacity: "不透明度", seed: "随机种子" };
const SnowPreview = dynamic(() => import("./snow-preview"), { loading: () => <p role="status" className="p-4">正在加载预览…</p> });

export function CatalogRow({ item }: { item: Extract<Row, { kind: "effect" | "plan" }> }) {
  const [preview, setPreview] = useState(false);
  if (item.kind === "plan") return (
    <article className="grid gap-3 p-5 text-sm lg:grid-cols-[13rem_1fr]">
      <div>
        <h2 className="font-semibold">{item.name} <span className="ml-2 text-xs text-primary">{item.status}</span></h2>
        <p className="mt-1 text-muted-foreground">{item.billing}</p>
      </div>
      <ul className="grid list-inside list-disc gap-2 marker:text-primary xl:grid-cols-2">
        {item.features.map(feature => <li key={feature}>{feature}</li>)}
      </ul>
    </article>
  );
  const Icon = icons[item.slug];
  return (
    <details className="group text-sm">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 p-4 hover:bg-muted/50 sm:px-6">
        <span className="grid size-12 place-items-center rounded-xl" style={{ backgroundColor: item.preview, color: item.defaults.color }}>
          <Icon aria-hidden />
        </span>
        <div className="mr-auto">
          <strong>{item.name.zh}</strong>
          <p className="mt-1 text-xs text-muted-foreground">草稿 · v{item.version}</p>
        </div>
        <span>{item.tier === "free" ? "免费版" : "Pro"}</span>
        <ChevronDown aria-hidden size={16} className="group-open:rotate-180" />
      </summary>
      <dl className="grid grid-cols-2 gap-4 bg-muted/30 p-5 lg:grid-cols-3 xl:grid-cols-6">
        <div><dt className="text-muted-foreground">颜色</dt><dd>{item.defaults.color}</dd></div>
        {(Object.keys(fields) as (keyof typeof fields)[]).map(key => (
          <div key={key}><dt className="text-muted-foreground">{fields[key]}</dt>
            <dd>{item.defaults[key]} <span className="text-xs text-muted-foreground">({ranges[key].join("–")})</span></dd>
          </div>
        ))}
      </dl>
      {item.slug === "snow" && <div className="px-5 pb-4 bg-muted/30">
        <Button aria-haspopup="dialog" className="h-10" onClick={() => setPreview(true)}><Snowflake />实时预览</Button>
        {preview && <SnowPreview defaults={item.defaults} fields={fields} close={() => setPreview(false)} />}
      </div>}
    </details>
  );
}
