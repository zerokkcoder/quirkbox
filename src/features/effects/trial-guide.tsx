"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2Icon } from "lucide-react";
import type { Locale } from "@/config/site";
import type { Messages } from "@/lib/i18n";
import { localizePath } from "@/i18n/navigation";
import type { Effect } from "./catalog";

export function TrialGuide({ item, locale, labels: l }: { item: Effect; locale: Locale; labels: Messages["effects"] }) {
  const [checked, setChecked] = useState<number[]>([]);
  const file = item.slug + ".js";
  const snippet = `<section data-sr-trial style="position:relative;min-height:320px">\n  <script src="/wp-content/uploads/starrudder/${file}"></script>\n</section>`;
  return (
    <section id="trial" data-testid="trial-guide" className="mt-10 grid gap-5 rounded-3xl border border-primary/25 bg-card p-5 shadow-sm sm:p-6">
      <div>
        <span className="inline-flex rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">{l.free}</span>
        <h2 className="mt-3 text-2xl font-bold">{l.trialTitle}</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">{l.trialBody}</p>
      </div>
      <div className="grid gap-3 text-sm leading-6 md:grid-cols-2">
        <div className="rounded-2xl border bg-muted/35 p-4">
          <h3 className="font-semibold">HTML</h3>
          <p className="mt-1 text-muted-foreground">{l.trialHtml}</p>
          <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-950 p-3 font-mono text-xs text-emerald-200"><code>{`<section data-sr-trial style="position:relative;min-height:320px">\n  <script src="/${file}"></script>\n</section>`}</code></pre>
        </div>
        <div className="rounded-2xl border bg-muted/35 p-4">
          <h3 className="font-semibold">WordPress</h3>
          <p className="mt-1 text-muted-foreground">{l.trialWordPress}</p>
          <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-950 p-3 font-mono text-xs text-emerald-200"><code>{snippet}</code></pre>
        </div>
      </div>
      <fieldset className="grid gap-2 rounded-2xl border bg-background p-4">
        <legend className="px-1 text-sm font-semibold">{l.trialChecklistLabel}</legend>
        {l.trialChecks.map((label, index) => (
          <label key={label} className="flex cursor-pointer items-start gap-2 text-sm leading-6">
            <input
              type="checkbox"
              className="mt-1.5 size-4 accent-primary"
              checked={checked.includes(index)}
              onChange={event => setChecked(current => event.target.checked ? [...current, index] : current.filter(value => value !== index))}
            />
            {label}
          </label>
        ))}
        {checked.length === l.trialChecks.length && <p role="status" className="mt-1 flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-300"><CheckCircle2Icon className="size-4" />{l.trialAfter}</p>}
      </fieldset>
      <p className="text-sm leading-6 text-muted-foreground">{l.trialCheck}</p>
      <Link href={localizePath(locale, "/pricing")} className="w-fit text-sm font-semibold text-primary underline underline-offset-4">{l.trialAfter}</Link>
    </section>
  );
}
