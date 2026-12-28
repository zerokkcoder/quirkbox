import { useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Layers, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import l from "./labels.json";
import { timeZoneLabel } from "./time";

import type { PaidPlan } from "@prisma/client";
import { PlanFields } from "./plan-fields";

export type Operation =
  | { action: "PAUSE_SITE" | "RESUME_SITE" | "ROLLBACK_SITE" | "REMOVE_SITE"; reference: string; label: string; requestId: string; orderId: string; revision: number; paused: boolean }
  | { action: "HOLD_PERIOD" | "RELEASE_PERIOD" | "CLOSE_DISPUTE" | "EXPORT_EVIDENCE"; reference: string; label: string; requestId: string; disputeRef: string; updatedAt: Date; canRevoke: boolean }
  | { action: "REPLAY_GRANTS"; reference: string; label: string; requestId: string; eventId: number }
  | { action: "RESEND_RECEIPT"; reference: string; label: string; requestId: string; previewOnly: boolean; live: boolean }
  | { action: "EXPORT_REVIEWS" }
  | { action: "PUBLISH_PLAN"; plan: PaidPlan; billing: string }
  | { action: "SAVE_PLAN"; plan?: PaidPlan; name?: string }
  | { action: "password" | "ADD_ADMIN" }
  | { action: "REFUND"; reference: string; label: string; amount: string; live: boolean }
  | { action: "RECONCILE" | "ENABLE_ADMIN" | "DISABLE_ADMIN" | "SIGN_OUT" | "REVOKE" | "GRANT"; reference: string; label: string; grantId?: number };

export function ActionDialog({ operation, pending, close, submit, children }: {
  operation: Operation;
  pending: boolean;
  close: () => void;
  submit: (event: FormEvent<HTMLFormElement>) => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [expiry, setExpiry] = useState("");
  const [decision, setDecision] = useState("");
  const { action } = operation;
  const editingPlan = action === "SAVE_PLAN";
  const destructive = action === "REMOVE_SITE" || action === "ROLLBACK_SITE" || action === "PAUSE_SITE" || decision === "lostRevoked" || action === "HOLD_PERIOD" || action === "REFUND" || action === "REVOKE" || action === "DISABLE_ADMIN" || action === "SIGN_OUT";
  const title = action === "password" ? l.change : l[action];

  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector<HTMLInputElement>("input:not([type=hidden])")?.focus();
    return () => dialog.close();
  }, []);

  return (
    <dialog ref={ref} aria-labelledby="admin-action-title"
      className={"m-auto max-h-[90dvh] w-[calc(100%-2rem)] rounded-2xl border bg-card p-0 text-foreground shadow-2xl backdrop:bg-slate-950/45 backdrop:backdrop-blur-sm " +
        (editingPlan ? "max-w-4xl overflow-hidden" : "max-w-md")}
      onCancel={event => { event.preventDefault(); if (!pending) close(); }}>
      <form className={editingPlan ? "flex max-h-[calc(90dvh-2px)] flex-col" : undefined} name={action} onSubmit={submit} aria-busy={pending}>
        <header className="flex shrink-0 items-center justify-between border-b px-5 py-4">
          <h2 id="admin-action-title" className="flex items-center gap-2.5 text-lg font-bold">
            {editingPlan && <Layers aria-hidden className="size-9 rounded-xl bg-primary/10 p-2 text-primary" />}
            {title}
          </h2>
          <Button type="button" size="icon" variant="ghost" disabled={pending} onClick={close} aria-label="关闭弹窗"><X /></Button>
        </header>
        <div className={editingPlan
          ? "scrollbar-hidden grid min-h-0 grid-cols-1 gap-5 overflow-y-auto overscroll-contain p-4 text-sm sm:px-6 sm:py-5"
          : "grid min-w-0 gap-4 p-5 text-sm"}>
          {"reference" in operation && <>
            <div className="grid gap-1 rounded-xl bg-muted/60 p-3 break-all">
              <strong>{operation.label}</strong>
              <span className="text-xs text-muted-foreground">{operation.reference}</span>
            </div>
            <input type="hidden" name="reference" value={operation.reference} />
            {(action === "GRANT" || action === "REVOKE") && <input type="hidden" name="grantId" value={operation.grantId ?? ""} />}
          </>}
          {operation.action === "PUBLISH_PLAN" && <>
            <input type="hidden" name="reference" value={operation.plan.id} />
            <input type="hidden" name="revision" value={operation.plan.revision} />
            <strong>{operation.plan.name} · {operation.billing}</strong>
            <p className="break-all text-xs text-muted-foreground">{operation.plan.productId} · 版本 {operation.plan.revision}</p>
            <p>将当前测试版本首次发布到 Waffo 正式商店，可用于真实交易。发布后无法再次用此操作覆盖。</p>
            <label className="grid gap-2">输入 {operation.plan.name} 确认发布
              <Input name="confirm" autoComplete="off" required />
            </label>
          </>}
          {operation.action === "SAVE_PLAN" && <PlanFields plan={operation.plan} name={operation.name} />}
          {operation.action === "EXPORT_REVIEWS" && <p>导出全部未解决的对账差异，每条记录一行。包含订单号和订单金额，不含买家邮箱或回调原文。请妥善保管文件。</p>}
          {operation.action === "RESEND_RECEIPT" && <>
            <input type="hidden" name="requestId" value={operation.requestId} />
            <p>{operation.live ? "正式订单将补发到购买账号当前绑定的邮箱。" : operation.previewOnly ? "当前仅生成预览，不会发送邮件。" : "仅向配置的测试收件箱补发，不会发送给订单买家。"}</p>
            <label className="flex items-start gap-2"><input type="checkbox" name="confirm" value="yes" required className="mt-1" />
              已核对原投递记录和补发原因，确认继续。</label>
          </>}
          {operation.action === "REPLAY_GRANTS" && <>
            <input type="hidden" name="requestId" value={operation.requestId} />
            <input type="hidden" name="eventId" value={operation.eventId} />
            <p>仅补齐该账期缺失的权益。不会再次扣款、延长有效期、恢复已撤销的权益或发送邮件。</p>
            <label className="flex items-start gap-2"><input type="checkbox" name="confirm" value="yes" required className="mt-1" />
              已核对收款记录及账期，确认补发缺失权益。</label>
          </>}
          {"disputeRef" in operation && <>
            <input type="hidden" name="requestId" value={operation.requestId} />
            <input type="hidden" name="disputeRef" value={operation.disputeRef} />
            <input type="hidden" name="updatedAt" value={new Date(operation.updatedAt).toISOString()} />
            {action === "CLOSE_DISPUTE" ? <>
              <fieldset className="grid gap-2">
                <legend className="mb-2 font-medium">商户申诉结果</legend>
                {["won", "lost", ...(operation.canRevoke ? ["lostRevoked"] : [])].map(value =>
                  <label key={value} className="flex items-center gap-2 rounded-lg border p-3 has-checked:border-primary">
                    <input type="radio" name="decision" required value={value} onChange={() => setDecision(value)} />
                    {value === "won" ? "胜诉，解除本案暂停" : value === "lost" ? "败诉，解除本案暂停并保留权益" : "败诉，永久撤销本期权益"}
                  </label>)}
              </fieldset>
              {decision === "lostRevoked" && <label className="grid gap-2 text-destructive">撤销不可恢复，请输入完整案件号确认
                <Input required name="confirmCase" pattern={operation.disputeRef} autoComplete="off" /></label>}
              <p>结案后无法改判。其他案件的暂停仍然有效。不会退款、扣款。</p>
            </> : <p>{action === "EXPORT_EVIDENCE" ? "仅下载本案交付快照和渠道记录。请核对文件后自行提交申诉。" :
              action === "HOLD_PERIOD" ? "本期托管特效和不限次 SEO 将暂停。" :
              "仅解除本案的限制。其他案件仍可暂停本期权益，已撤销的权益不会恢复。"}</p>}
            <label className="flex items-start gap-2"><input type="checkbox" name="confirm" value="yes" required className="mt-1" />
              已在 Waffo 核实案件状态及对应账期，确认执行。</label>
          </>}
          {"paused" in operation && <>
            <input type="hidden" name="orderId" value={operation.orderId} />
            <input type="hidden" name="revision" value={operation.revision} />
            <input type="hidden" name="paused" value={String(operation.paused)} />
            <input type="hidden" name="requestId" value={operation.requestId} />
            {action === "REMOVE_SITE" ? <>
              <p>原脚本将失效，发布历史和访问统计会永久删除。重新绑定需要再次验证域名。</p>
              <label className="grid gap-2">输入完整域名确认解绑
                <Input name="confirm" required autoComplete="off" />
              </label>
            </> : <>
              <p>{action === "PAUSE_SITE" ? "后续请求将停止加载特效，站主可自行恢复。" :
                action === "RESUME_SITE" ? "恢复当前版本，发布路径和时间限制仍然有效。" :
                  "将版本 " + (operation.revision - 1) + " 的特效、路径和排期重新发布为新版本，保留当前暂停状态。"}</p>
              <label><input type="checkbox" name="confirm" value="yes" required /> 已核对域名和发布版本，确认执行。</label>
            </>}
          </>}
          {("paused" in operation || "disputeRef" in operation || action === "REPLAY_GRANTS" || action === "RESEND_RECEIPT" || action === "EXPORT_REVIEWS") && <label className="grid gap-2">
            操作原因（写入审计记录）
            <Input name="reason" required maxLength={255} autoComplete="off" placeholder="请勿填写密码、验证码或个人隐私信息" />
          </label>}
          {action === "GRANT" && <label className="grid min-w-0 gap-2 font-medium">
            {l.expires}
            <Input className="h-11 dark:scheme-dark" type="datetime-local" name="expiresAt" required value={expiry} onChange={e => setExpiry(e.target.value)} />
            <span className="text-xs font-normal text-muted-foreground">
              {timeZoneLabel(expiry && Number.isFinite(Date.parse(expiry)) ? new Date(expiry) : undefined)}
            </span>
          </label>}
          {operation.action === "REFUND" && <>
            <label className="grid gap-2">退款金额（美元，最多 {operation.amount}）
              <Input name="amount" type="number" min="0.01" max={operation.amount} step="0.01" required />
            </label>
            <label className="grid gap-2">退款原因（买家可见）
              <Input name="reason" required maxLength={255} autoComplete="off" />
            </label>
            <p>{operation.live ? "正式订单，提交后会申请真实退款。" : "沙箱订单，不涉及真实退款。"}全额退款成功后撤销该期权益，部分退款保留权益。</p>
            {operation.live && <label><input type="checkbox" required name="confirm" value="yes" /> 已核对付款编号和金额，确认申请真实退款。</label>}
          </>}
          {action === "RECONCILE" && <p>将查询对应环境的 Waffo 订单。已付款订单会同步当前账期、退款和权益。超过 30 分钟且平台没有付款记录的待支付订单将请求取消。此操作不会发起退款。</p>}
          {action === "DISABLE_ADMIN" && <p>该管理员将立即退出，重新启用前无法登录。</p>}
          {action === "ENABLE_ADMIN" && <p>重新启用后，该管理员可使用原密码登录。</p>}
          {action === "SIGN_OUT" && <p>该用户所有设备上的登录会话将立即失效。</p>}
          {action === "REVOKE" && <p>该额度下的有效人工及历史 Pro 授权将立即失效。</p>}
          {children}
        </div>
        <footer className="flex shrink-0 justify-end gap-3 border-t px-5 py-4">
          <Button type="button" className="h-10" variant="outline" disabled={pending} onClick={close}>取消</Button>
          <Button type="submit" className="h-10" variant={destructive ? "destructive" : "default"} disabled={pending}>
            {pending ? l.loading : action === "CLOSE_DISPUTE" ? "确认结案" : action === "EXPORT_EVIDENCE" ? "下载证据" :
              action === "EXPORT_REVIEWS" ? "导出 CSV" : operation.action === "RESEND_RECEIPT" ? (operation.previewOnly ? "生成预览" : "确认补发") :
              action === "REPLAY_GRANTS" ? "确认重放" : action === "PUBLISH_PLAN" ? "确认发布" : destructive || action === "RESUME_SITE" || action === "RELEASE_PERIOD" || action === "RECONCILE" || action === "ENABLE_ADMIN" ? "确认执行" : l.save}
          </Button>
        </footer>
      </form>
    </dialog>
  );
}
