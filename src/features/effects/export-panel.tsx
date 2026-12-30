import { useRef, useState } from "react";
import Link from "next/link";
import { Copy, Download } from "lucide-react";
import type { Locale } from "@/config/site";
import type { Messages } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/features/image-studio/lib/output";
import { localizePath } from "@/i18n/navigation";
import type { Effect } from "./catalog";
import type { Settings } from "./runtime";
import { effectScript } from "./export";
import { plans } from "@/config/plans";
import { PricingLink } from "@/features/billing/checkout-button";

export function ExportPanel({ item, locale, labels: l, commerce, source, settings, selling }: {
  item: Effect; locale: Locale; labels: Messages["effects"]; commerce: Messages["commerce"]; source: string; settings: Settings; selling: boolean;
}) {
  const manual = useRef<HTMLTextAreaElement>(null);
  const [result, setResult] = useState<{ settings: Settings; message: string }>();
  const panel = "grid gap-3 p-5 text-sm";
  const [busy, setBusy] = useState(false);
  const free = item.tier === "free";
  const buyLabel = l.buyEffect.replace("{price}", plans[0].usd.toFixed(2));
  const script = free ? effectScript(item, source, settings) : "";
  const code = "<script>\n" + script + "\n</script>";
  const html = (js: string) => `<!doctype html><html lang="${locale}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${item.name[locale]} · StarRudder</title><style>body{margin:0;background:radial-gradient(ellipse at bottom,${item.preview},#090e22)}main{height:100dvh}button{position:fixed;bottom:20px;left:20px;padding:10px 18px;border:0;border-radius:18px;cursor:pointer}</style>
<main data-sr-demo><script>\n${js}\n</script></main><button type="button"></button><script>
const toggle=document.querySelector("button"),fx=document.querySelector("main").starRudderEffect;
const motion=matchMedia("(prefers-reduced-motion: reduce)");
function pause(value){fx.pause(value);toggle.textContent=value?"${l.play}":"${l.pause}";toggle.onclick=()=>pause(!value)}
pause(motion.matches);motion.onchange=()=>{if(motion.matches)pause(true)};
</script></html>`;
  async function save(format: "html" | "js") {
    setBusy(true);
    setResult(undefined);
    try {
      let js = script;
      if (!free) {
        const response = await fetch("/api/billing/downloads", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slug: item.slug, settings }),
        });
        if (response.status === 401) {
          location.assign(localizePath(locale, "/login") + "?next=" + encodeURIComponent(location.pathname));
          return;
        }
        if (response.status === 403) return setResult({ settings, message: l.needPlan });
        if (!response.ok) throw Error();
        js = await response.text();
      }
      const file = format === "js" ? new Blob([js], { type: "text/javascript" })
        : new Blob([html(js)], { type: "text/html;charset=utf-8" });
      downloadBlob(file, item.slug + "." + format);
    } catch {
      setResult({ settings, message: l.failedDownload });
    } finally {
      setBusy(false);
    }
  }

  return <div className={panel}>
    {free ? <Button className="h-11" onClick={async () => {
      try {
        await navigator.clipboard.writeText(code);
        setResult({ settings, message: l.copied });
      } catch {
        setResult({ settings, message: l.manual });
        if (manual.current) {
          manual.current.closest("details")!.open = true;
          manual.current.focus();
          manual.current.select();
        }
      }
    }}><Copy />{l.copy}</Button> : <p className="text-muted-foreground">{l.planned}</p>}
    {result?.settings === settings && <p role="status">{result.message}</p>}
    <div className="flex flex-wrap gap-2">
      <Button disabled={busy} variant="outline" className="h-10 grow" onClick={() => save("html")}><Download />{l.html}</Button>
      <Button disabled={busy} variant="outline" className="h-10 grow" onClick={() => save("js")}>{l.js}</Button>
    </div>
    {free ? <details>
      <summary className="cursor-pointer font-medium">{l.code}</summary>
      <textarea ref={manual} readOnly value={code} aria-label={l.code} dir="ltr" spellCheck={false} onFocus={e => e.target.select()}
        className="mt-2 h-40 w-full rounded-xl bg-slate-950 p-3 font-mono text-xs text-emerald-200" />
    </details> : <PricingLink locale={locale} selling={selling} labels={commerce} buy={buyLabel} guestLabel={buyLabel} />}
    <p className="text-xs leading-5 text-muted-foreground">{l.embed}</p>
    <Link className="text-primary hover:underline" href={localizePath(locale, "/docs")}>{l.install}</Link>
  </div>;
}
