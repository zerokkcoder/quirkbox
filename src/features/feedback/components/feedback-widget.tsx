"use client";

import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { CheckCircle2Icon, MessageSquarePlusIcon, SendIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/config/site";
import type { Messages } from "@/lib/i18n";
import { feedbackKinds } from "../lib/validation";

type Labels = Messages["feedbackWidget"];
type ErrorKey = keyof Labels["errors"];
type State = "idle" | "sending" | "sent" | "error";

export function FeedbackWidget({ locale, labels: l }: { locale: Locale; labels: Labels }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<State>("idle");
  const [error, setError] = useState<ErrorKey>("generic");
  const [message, setMessage] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    if (!open || !dialog.current || dialog.current.open) return;
    dialog.current.showModal();
    dialog.current.querySelector<HTMLElement>("[data-feedback-focus]")?.focus();
  }, [open]);

  function openForm() {
    setState("idle");
    setError("generic");
    setMessage("");
    setOpen(true);
  }

  function close() {
    if (state === "sending") return;
    dialog.current?.close();
    setOpen(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("sending");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: form.get("kind"),
          message: form.get("message"),
          contact: form.get("contact"),
          page: location.pathname,
          locale,
          website: form.get("website"),
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (response.ok && result.ok) {
        setState("sent");
        setMessage("");
        return;
      }
      const code = result.error as ErrorKey;
      setError(Object.hasOwn(l.errors, code) ? code : "generic");
      setState("error");
    } catch {
      setError("generic");
      setState("error");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={openForm}
        className="fixed right-4 bottom-4 z-40 inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border bg-card px-4 text-sm font-semibold shadow-lg transition hover:border-primary/50 hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:right-6 sm:bottom-6"
      >
        <MessageSquarePlusIcon aria-hidden className="size-4 text-primary" />{l.button}
      </button>

      <dialog
        ref={dialog}
        aria-labelledby="feedback-title"
        className="m-auto max-h-[min(90dvh,46rem)] w-[calc(100%-1.5rem)] max-w-lg overflow-hidden rounded-2xl border bg-card p-0 text-foreground shadow-2xl backdrop:bg-slate-950/45 backdrop:backdrop-blur-sm"
        onClose={() => setOpen(false)}
        onCancel={event => { if (state === "sending") event.preventDefault(); }}
        onClick={event => { if (event.target === event.currentTarget) close(); }}
      >
        <div className="flex max-h-[min(90dvh,46rem)] flex-col">
          <header className="flex shrink-0 items-center justify-between border-b px-5 py-4">
            <h2 id="feedback-title" className="text-lg font-bold">{l.title}</h2>
            <Button type="button" size="icon" variant="ghost" disabled={state === "sending"} onClick={close} aria-label={l.close}><XIcon /></Button>
          </header>

          {state === "sent" ? (
            <div className="grid justify-items-center gap-3 px-6 py-10 text-center">
              <CheckCircle2Icon aria-hidden className="size-12 rounded-2xl bg-emerald-500/10 p-2.5 text-emerald-600 dark:text-emerald-300" />
              <h3 className="text-lg font-bold">{l.sentTitle}</h3>
              <p className="max-w-sm text-sm leading-6 text-muted-foreground">{l.sentBody}</p>
              <div className="mt-2 flex flex-wrap justify-center gap-2">
                <Button type="button" variant="outline" onClick={openForm}>{l.another}</Button>
                <Button type="button" onClick={close}>{l.close}</Button>
              </div>
            </div>
          ) : (
            <form onSubmit={submit} className="scrollbar-hidden grid min-h-0 gap-4 overflow-y-auto p-5 text-sm">
              <p className="leading-6 text-muted-foreground">{l.intro}</p>
              <fieldset className="grid gap-2">
                <legend className="mb-1 font-semibold">{l.kind}</legend>
                <div className="grid grid-cols-3 gap-2">
                  {feedbackKinds.map((kind, index) => (
                    <label key={kind} className="flex cursor-pointer items-center justify-center rounded-xl border px-2 py-2.5 text-center text-xs font-medium has-checked:border-primary has-checked:bg-primary/10 has-checked:text-primary">
                      <input
                        type="radio"
                        name="kind"
                        value={kind}
                        defaultChecked={index === 0}
                        className="sr-only"
                        data-feedback-focus={index === 0 ? "" : undefined}
                      />{l.kinds[kind]}
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="grid gap-2 font-semibold">
                {l.message}
                <textarea
                  name="message"
                  required
                  minLength={5}
                  maxLength={2000}
                  rows={6}
                  value={message}
                  onChange={event => setMessage(event.target.value)}
                  placeholder={l.placeholder}
                  className="min-h-32 resize-y rounded-xl border bg-background p-3 font-normal leading-6 outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
                />
                <span className="text-right text-xs font-normal text-muted-foreground">{message.length}/2000</span>
              </label>
              <label className="grid gap-1.5 font-semibold">
                {l.contact}
                <input
                  name="contact"
                  type="text"
                  maxLength={254}
                  autoComplete="email"
                  className="h-10 rounded-xl border bg-background px-3 font-normal outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
                />
                <span className="text-xs font-normal leading-5 text-muted-foreground">{l.contactHint}</span>
              </label>
              <div className="sr-only" aria-hidden="true">
                <label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
              </div>
              <p className="rounded-xl bg-muted/60 p-3 text-xs leading-5 text-muted-foreground">{l.privacy}</p>
              {state === "error" && <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{l.errors[error]}</p>}
              <div className="flex justify-end gap-2 border-t pt-4">
                <Button type="button" variant="outline" disabled={state === "sending"} onClick={close}>{l.close}</Button>
                <Button type="submit" disabled={state === "sending" || message.trim().length < 5}>{state === "sending" ? l.sending : <><SendIcon />{l.submit}</>}</Button>
              </div>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}
