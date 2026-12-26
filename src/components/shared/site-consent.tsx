"use client";

import { useEffect, useRef, useState } from "react";
import { CookieIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Messages } from "@/lib/i18n";
import { consentKey, readChoice, saveChoice, type Choice } from "@/lib/site-consent";
import { readThemePreference } from "@/lib/theme";

const off = { theme: false, cache: false };

export function SiteConsent({ labels: l }: { labels: Messages["siteConsent"] }) {
  const [panel, setPanel] = useState<"notice" | "settings" | null>(null);
  const [choice, setChoice] = useState(off);
  const [warning, setWarning] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    function sync(event?: StorageEvent) {
      if (event?.key && event.key !== consentKey) return;
      const current = readChoice();
      setChoice(current ?? off);
      setPanel(current ? null : "notice");
    }
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  useEffect(() => {
    if (panel === "settings") heading.current?.focus();
  }, [panel]);

  function close() {
    setPanel(null);
    trigger.current?.focus({ preventScroll: true });
  }

  function save(next: Choice) {
    setWarning(!saveChoice(next, readThemePreference()));
    setChoice(next);
    close();
  }

  return (
    <>
      <button type="button" ref={trigger} data-testid="site-settings" aria-expanded={!!panel}
        className="cursor-pointer text-muted-foreground hover:text-foreground"
        onClick={() => { setChoice(readChoice() ?? off); setPanel("settings"); }}>{l.settings}</button>
      {warning && <span role="status" className="text-xs">{l.warning}</span>}
      {panel && (
        <section aria-labelledby="consent-heading" data-testid="site-notice"
          onKeyDown={e => { if (e.key === "Escape") close(); }}
          className="fixed right-3 bottom-3 z-50 max-h-[80dvh] w-[min(26rem,calc(100vw-1.5rem))] overflow-auto rounded-2xl border bg-card p-5 text-left text-sm text-card-foreground shadow-xl sm:right-5 sm:bottom-5">
          <div className="flex items-center gap-2">
            <CookieIcon className="size-5 text-primary" />
            <h2 ref={heading} tabIndex={-1} id="consent-heading" className="flex-1 text-base font-semibold outline-none">{l.heading}</h2>
            <Button size="icon-sm" variant="ghost" aria-label={l.close} onClick={close}><XIcon /></Button>
          </div>
          <p className="mt-2 leading-5 text-muted-foreground">{l.message}</p>
          {panel === "settings" && (
            <div className="mt-3 grid gap-3 border-y py-3">
              {(["theme", "cache"] as const).map(key => (
                <label key={key} className="flex items-center justify-between gap-3">
                  {l[key]}
                  <input type="checkbox" data-testid={"site-" + key} className="size-4 accent-primary" checked={choice[key]}
                    onChange={e => setChoice({ ...choice, [key]: e.target.checked })} />
                </label>
              ))}
              <p className="text-xs leading-5 text-muted-foreground">{l.details}</p>
            </div>
          )}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button variant="outline" data-testid="site-reject" onClick={() => save(off)}>{l.reject}</Button>
            <Button variant="outline" data-testid="site-accept" onClick={() => save({ theme: true, cache: true })}>{l.accept}</Button>
            {panel === "notice" ?
              <Button variant="ghost" data-testid="site-manage" className="col-span-2" onClick={() => setPanel("settings")}>{l.manage}</Button> :
              <Button className="col-span-2" data-testid="site-save" onClick={() => save(choice)}>{l.save}</Button>}
          </div>
        </section>
      )}
    </>
  );
}
