import { useRef } from "react";
import { SettingsIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Messages } from "@/lib/i18n";
import { defaults, modes, type Settings } from "../lib/timer";

export function TimerSettings({ labels, settings, save }: {
  labels: Messages["pomodoroTimer"];
  settings: Settings;
  save: (settings: Settings) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <Button variant="ghost" size="icon-lg" title={labels.settings} aria-label={labels.settings}
        data-testid="pom-settings" onClick={() => {
          dialog.current?.querySelector("form")?.reset();
          dialog.current?.showModal();
        }}>
        <SettingsIcon />
      </Button>
      <dialog ref={dialog} aria-labelledby="pom-heading"
        className="m-auto w-[min(92vw,26rem)] rounded-2xl border bg-card p-5 text-card-foreground shadow-xl backdrop:bg-black/45">
        <form className="grid gap-5" onSubmit={event => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          save({
            focus: Number(data.get("focus")), short: Number(data.get("short")),
            long: Number(data.get("long")), interval: Number(data.get("interval")),
            sound: data.has("sound"),
          });
          dialog.current?.close();
        }}>
          <div className="flex items-center justify-between">
            <h2 id="pom-heading" className="text-lg font-semibold">{labels.settings}</h2>
            <Button variant="ghost" size="icon" aria-label={labels.close} onClick={() => dialog.current?.close()}><XIcon /></Button>
          </div>
          <fieldset>
            <legend className="mb-3 text-sm font-medium">{labels.minutes}</legend>
            <div className="grid grid-cols-3 gap-3">
              {modes.map(mode => (
                <label key={mode} className="grid gap-2 text-sm">
                  {labels[mode]}
                  <Input name={mode} type="number" min={1} max={180} required defaultValue={settings[mode]} />
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex items-center justify-between gap-2 text-sm">
            {labels.interval}
            <Input className="w-20" name="interval" type="number" min={1} max={12} required defaultValue={settings.interval} />
          </label>
          <label className="flex items-center justify-between text-sm">
            {labels.sound}
            <input className="size-4" name="sound" type="checkbox" defaultChecked={settings.sound} />
          </label>
          <p className="text-sm text-muted-foreground">{labels.hint}</p>
          <div className="flex flex-wrap justify-between gap-2">
            <Button variant="outline" onClick={event => {
              for (const input of event.currentTarget.form!.querySelectorAll("input")) {
                if (input.type === "checkbox") input.checked = defaults.sound;
                else input.value = String(defaults[input.name as keyof Settings]);
              }
            }}>{labels.defaults}</Button>
            <Button type="submit" data-testid="pom-save">{labels.save}</Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
