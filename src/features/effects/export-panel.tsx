import { useRef, useState } from "react";
import Link from "next/link";
import { Copy, Download } from "lucide-react";
import type { Locale } from "@/config/site";
import type { Messages } from "@/lib/i18n";
import { Button, buttonVariants } from "@/components/ui/button";
import { downloadBlob } from "@/features/image-studio/lib/output";
import { localizePath } from "@/i18n/navigation";
import type { Effect } from "./catalog";
import type { Settings } from "./runtime";
import { freeScript } from "./export";

export function ExportPanel({ item, locale, labels: l, source, settings }: {
  item: Effect; locale: Locale; labels: Messages["effects"]; source: string; settings: Settings;
}) {
  const manual = useRef<HTMLTextAreaElement>(null);
  const [result, setResult] = useState<{ settings: Settings; message: string }>();
  const panel = "grid gap-3 border-t p-5 text-sm";
  if (item.tier === "pro") return <div className={panel}>
    <p className="text-muted-foreground">{l.planned}</p>
    <Link className={buttonVariants({ variant: "outline", className: "h-11" })} href={localizePath(locale, "/pricing")}>{l.plans}</Link>
  </div>;

  const script = freeScript(item, source, settings);
  const code = "<script>\n" + script + "\n</script>";
  const html = `<!doctype html><html lang="${locale}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${item.name[locale]} · StarRudder</title><style>body{margin:0;background:radial-gradient(ellipse at bottom,${item.preview},#090e22)}main{height:100dvh}button{position:fixed;bottom:20px;left:20px;padding:10px 18px;border:0;border-radius:18px;cursor:pointer}</style>
<main>${code}</main><button type="button"></button><script>
const toggle=document.querySelector("button"),fx=document.querySelector("main").starRudderEffect;
const motion=matchMedia("(prefers-reduced-motion: reduce)");
function pause(value){fx.pause(value);toggle.textContent=value?"${l.play}":"${l.pause}";toggle.onclick=()=>pause(!value)}
pause(motion.matches);motion.onchange=()=>{if(motion.matches)pause(true)};
</script></html>`;
  return <div className={panel}>
    <Button className="h-11" onClick={async () => {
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
    }}><Copy />{l.copy}</Button>
    {result?.settings === settings && <p role="status">{result.message}</p>}
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" className="h-10 grow" onClick={() => downloadBlob(new Blob([html], { type: "text/html;charset=utf-8" }), item.slug + ".html")}><Download />{l.html}</Button>
      <Button variant="outline" className="h-10 grow" onClick={() => downloadBlob(new Blob([script], { type: "text/javascript" }), item.slug + ".js")}>{l.js}</Button>
    </div>
    <details>
      <summary className="cursor-pointer font-medium">{l.code}</summary>
      <textarea ref={manual} readOnly value={code} aria-label={l.code} dir="ltr" spellCheck={false} onFocus={e => e.target.select()}
        className="mt-2 h-40 w-full rounded-xl bg-slate-950 p-3 font-mono text-xs text-emerald-200" />
    </details>
    <p className="text-xs leading-5 text-muted-foreground">{l.embed}</p>
    <Link className="text-primary hover:underline" href={localizePath(locale, "/docs")}>{l.install}</Link>
  </div>;
}
