import { useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import l from "./labels.json";
import { timeZoneLabel } from "./time";

import type { PaidPlan } from "@prisma/client";
import { PlanFields } from "./plan-fields";

export type Operation =
  | { action: "SAVE_PLAN"; plan?: PaidPlan; name?: string }
  | { action: "search" | "password" | "ADD_ADMIN" }
  | { action: "ENABLE_ADMIN" | "DISABLE_ADMIN" | "SIGN_OUT" | "REVOKE" | "GRANT"; reference: string; label: string; grantId?: number };

export function ActionDialog({ operation, pending, close, submit, children }: {
  operation: Operation;
  pending: boolean;
  close: () => void;
  submit: (event: FormEvent<HTMLFormElement>) => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [expiry, setExpiry] = useState("");
  const { action } = operation;
  const destructive = action === "REVOKE" || action === "DISABLE_ADMIN" || action === "SIGN_OUT";
  const title = action === "password" ? l.change : l[action];

  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector<HTMLInputElement>("input:not([type=hidden])")?.focus();
    return () => dialog.close();
  }, []);

  return (
    <dialog ref={ref} aria-labelledby="admin-action-title"
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-md rounded-2xl border bg-card p-0 text-foreground shadow-2xl backdrop:bg-slate-950/45 backdrop:backdrop-blur-sm"
      onCancel={event => { event.preventDefault(); if (!pending) close(); }}>
      <form name={action} onSubmit={submit} aria-busy={pending}>
        <header className="flex items-center justify-between border-b px-5 py-4">
          <h2 id="admin-action-title" className="text-lg font-bold">{title}</h2>
          <Button type="button" size="icon" variant="ghost" disabled={pending} onClick={close} aria-label="关闭弹窗"><X /></Button>
        </header>
        <div className="grid min-w-0 gap-4 p-5 text-sm">
          {"reference" in operation && <>
            <div className="grid gap-1 rounded-xl bg-muted/60 p-3 break-all">
              <strong>{operation.label}</strong>
              <span className="text-xs text-muted-foreground">{operation.reference}</span>
            </div>
            <input type="hidden" name="reference" value={operation.reference} />
            {(action === "GRANT" || action === "REVOKE") && <input type="hidden" name="grantId" value={operation.grantId ?? ""} />}
          </>}
          {operation.action === "SAVE_PLAN" && <PlanFields plan={operation.plan} name={operation.name} />}
          {action === "GRANT" && <label className="grid min-w-0 gap-2 font-medium">
            {l.expires}
            <Input className="h-11 dark:scheme-dark" type="datetime-local" name="expiresAt" required value={expiry} onChange={e => setExpiry(e.target.value)} />
            <span className="text-xs font-normal text-muted-foreground">
              {timeZoneLabel(expiry && Number.isFinite(Date.parse(expiry)) ? new Date(expiry) : undefined)}
            </span>
          </label>}
          {action === "DISABLE_ADMIN" && <p>该管理员将立即退出，重新启用前无法登录。</p>}
          {action === "ENABLE_ADMIN" && <p>重新启用后，该管理员可使用原密码登录。</p>}
          {action === "SIGN_OUT" && <p>该用户所有设备上的登录会话将立即失效。</p>}
          {action === "REVOKE" && <p>该额度下的有效人工及历史 Pro 授权将立即失效。</p>}
          {children}
        </div>
        <footer className="flex justify-end gap-3 border-t px-5 py-4">
          <Button type="button" className="h-10" variant="outline" disabled={pending} onClick={close}>取消</Button>
          <Button type="submit" className="h-10" variant={destructive ? "destructive" : "default"} disabled={pending}>
            {pending ? l.loading : action === "search" ? l.search : destructive || action === "ENABLE_ADMIN" ? "确认执行" : l.save}
          </Button>
        </footer>
      </form>
    </dialog>
  );
}
