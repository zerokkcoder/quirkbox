import { useState } from "react";
import { Input } from "@/components/ui/input";
import type { PaidPlan } from "@prisma/client";

export function PlanFields({ plan, name }: { plan?: PaidPlan; name?: string }) {
  const [mode, setMode] = useState(plan?.syncState === "synced" ? "sync" : !plan || plan.syncState === "draft" ? "local" : "bind");
  return <>
    <input type="hidden" name="id" value={plan?.id ?? ""} />
    <input type="hidden" name="revision" value={plan?.revision ?? 0} />
    <label className="grid gap-1.5">套餐名称
      <Input required name="name" maxLength={64} defaultValue={plan?.name ?? name} readOnly={!!name} />
    </label>
    <div className="grid grid-cols-2 gap-3">
      <label className="grid gap-1.5">订阅周期
        <select className="h-10 rounded-lg border bg-background px-2" name="period" defaultValue={plan?.period ?? (name === "Business" ? "yearly" : "monthly")}>
          <option value="monthly">按月</option><option value="quarterly">按季</option>
          <option value="yearly">按年</option><option value="weekly">按周</option>
        </select>
      </label>
      <label className="grid gap-1.5">价格（USD）
        <Input required name="amount" type="number" min="0.01" step="0.01" max="42949672.95" defaultValue={plan && (plan.amountMinor / 100).toFixed(2)} />
      </label>
    </div>
    <label className="grid gap-1.5">商品描述（英文）
      <textarea className="min-h-24 rounded-lg border bg-background p-2" name="description" defaultValue={plan?.description} maxLength={600} required />
    </label>
    <label className="grid gap-1.5">套餐权益（英文，每行一项）
      <textarea className="min-h-28 rounded-lg border bg-background p-2" name="benefits" defaultValue={plan?.benefits} maxLength={900} required />
    </label>
    <fieldset className="grid gap-3 rounded-xl border bg-muted/40 p-3">
      <legend className="font-semibold">Waffo · 测试环境</legend>
      <select name="mode" className="h-10 w-full rounded-lg border bg-background px-2" value={mode} onChange={e => setMode(e.target.value)}>
        {plan?.productId && plan.syncState === "synced" ? <option value="sync">更新已绑定商品</option> : <>
          {(!plan || plan.syncState === "draft") && <option value="local">只保存本地草稿</option>}
          <option value="bind">绑定并更新已有订阅商品</option>
          {(!plan || plan.syncState === "draft") && <option value="create">同步创建订阅商品</option>}
        </>}
      </select>
      {mode === "bind" || mode === "sync" ? <label className="grid gap-1.5">商品 ID
        <Input name="productId" required readOnly={!!plan?.productId} defaultValue={plan?.productId ?? ""}
          placeholder="PROD_…" pattern="PROD_[a-zA-Z0-9]{22}" />
      </label> : <input type="hidden" name="productId" value="" />}
      {mode !== "local" && <p className="text-xs leading-5 text-muted-foreground">
        默认开启商品描述自动翻译，此开关由测试和正式环境共用。将写入名称、周期、美元价格、描述、权益、订单页地址和套餐标识。保留已有封面。不会发布到正式环境。
      </p>}
    </fieldset>
  </>;
}
