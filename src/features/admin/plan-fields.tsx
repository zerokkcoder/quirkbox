import { useState } from "react";
import { Input } from "@/components/ui/input";
import type { PaidPlan } from "@prisma/client";

const textArea = "scrollbar-hidden field-sizing-content w-full min-w-0 resize-none rounded-xl border border-input bg-background px-3 py-2.5 text-base leading-relaxed font-normal transition focus:border-ring focus:ring-3 focus:ring-ring/20 focus:outline-none md:text-sm md:leading-6";
const select = "h-10 w-full min-w-0 rounded-lg border border-input bg-background px-2 focus:border-ring focus:ring-3 focus:ring-ring/20 focus:outline-none";

function PlanCopy({ plan, zh = false }: { plan?: PaidPlan; zh?: boolean }) {
  const suffix = zh ? "Zh" : "";
  return <div className="grid min-w-0 content-start gap-4">
    <label className="grid min-w-0 grid-cols-1 gap-2 font-medium">商品描述
      <textarea className={textArea + " min-h-24"} rows={4} name={"description" + suffix}
        defaultValue={(zh ? plan?.descriptionZh : plan?.description) ?? ""} maxLength={600} required />
    </label>
    <label className="grid min-w-0 grid-cols-1 gap-2 font-medium">
      <span className="flex items-center justify-between">套餐权益<span className="text-xs font-normal text-muted-foreground">每行一项</span></span>
      <textarea className={textArea + " min-h-36"} rows={6} name={"benefits" + suffix}
        defaultValue={(zh ? plan?.benefitsZh : plan?.benefits) ?? ""} maxLength={900} required />
    </label>
  </div>;
}

export function PlanFields({ plan, name }: { plan?: PaidPlan; name?: string }) {
  const [mode, setMode] = useState(plan?.syncState === "synced" ? "sync" : !plan || plan.syncState === "draft" ? "local" : "bind");
  if (plan?.name === "Free") return <>
    <input type="hidden" name="id" value={plan.id} />
    <input type="hidden" name="revision" value={plan.revision} />
    <input type="hidden" name="mode" value="free" />
    <p className="rounded-xl bg-muted p-3">免费版 · 累计 3 次联网扫描。保存后更新中英文定价页，不涉及支付。</p>
    <div className="grid gap-6 md:grid-cols-2">
      {["中文", "英文"].map(language => <fieldset key={language} className="min-w-0">
        <legend className="mb-3 font-semibold text-primary">{language}</legend>
        <PlanCopy plan={plan} zh={language === "中文"} />
      </fieldset>)}
    </div>
  </>;
  return <>
    <input type="hidden" name="id" value={plan?.id ?? ""} />
    <input type="hidden" name="revision" value={plan?.revision ?? 0} />
    <div className="grid grid-cols-2 gap-3 md:grid-cols-[2fr_1fr_1fr]">
      <label className="col-span-2 grid gap-1.5 md:col-span-1">套餐名称
        <Input className="h-10 read-only:bg-muted/50" required name="name" maxLength={64} defaultValue={plan?.name ?? name} readOnly={!!name} />
      </label>
      <label className="grid gap-1.5">订阅周期
        <select className={select} name="period" defaultValue={plan?.period ?? (name === "Business" ? "yearly" : "monthly")}>
          <option value="monthly">按月</option><option value="quarterly">按季</option>
          <option value="yearly">按年</option><option value="weekly">按周</option>
        </select>
      </label>
      <label className="grid gap-1.5">价格（USD）
        <Input className="h-10" required name="amount" type="number" min="0.01" step="0.01" max="42949672.95" defaultValue={plan && (plan.amountMinor / 100).toFixed(2)} />
      </label>
    </div>
    <div className="grid items-start gap-5 md:grid-cols-[1.25fr_1fr] md:gap-6">
      <fieldset className="min-w-0">
        <legend className="mb-3 font-semibold text-primary">商品文案 · 英文</legend>
        <PlanCopy plan={plan} />
      </fieldset>
      <div className="grid min-w-0 gap-4">
        <fieldset className="grid min-w-0 grid-cols-1 gap-3 rounded-xl border p-3">
          <legend className="font-semibold">订阅权益</legend>
          <div className="grid grid-cols-2 gap-3">
            {name === "Pro" || name === "Business" ? <div>SEO 联网扫描<p className="pt-2 font-semibold text-primary">付费期内不限次</p></div> : <label>SEO 扫描次数<Input type="number" min="1" max="999999999" name="seoScans" placeholder="未设定" defaultValue={plan?.seoScans ?? ""} /></label>}
            <label>授权域名数<Input type="number" min="1" max="999999999" name="domains" placeholder="未设定" defaultValue={plan?.domains ?? ""} /></label>
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-2">
            {(["effects", "clientSites", "hosting"] as const).map(key => <label key={key} className="flex items-center gap-2">
              <input className="size-4 accent-primary" type="checkbox" name={key} defaultChecked={plan?.[key]} />
              {{ effects: "Pro 特效库", clientSites: "客户项目许可", hosting: "脚本托管" }[key]}
            </label>)}
          </div>
          <p className="text-xs text-muted-foreground">客户许可和托管需同时勾选特效库。</p>
        </fieldset>
        <fieldset className="grid min-w-0 grid-cols-1 gap-3 rounded-xl border bg-muted/40 p-3">
          <legend className="font-semibold">Waffo · 测试环境</legend>
          <select aria-label="同步方式" name="mode" className={select} value={mode} onChange={e => setMode(e.target.value)}>
            {plan?.productId && plan.syncState === "synced" ? <option value="sync">更新已绑定商品</option> : <>
              {(!plan || plan.syncState === "draft") && <option value="local">只保存本地草稿</option>}
              <option value="bind">绑定并更新已有订阅商品</option>
              {(!plan || plan.syncState === "draft") && <option value="create">同步创建订阅商品</option>}
            </>}
          </select>
          {mode === "bind" || mode === "sync" ? <label className="grid gap-1.5">商品 ID
            <Input className="h-10 md:text-xs" name="productId" required readOnly={!!plan?.productId} defaultValue={plan?.productId ?? ""}
              placeholder="PROD_…" pattern="PROD_[a-zA-Z0-9]{22}" />
          </label> : <input type="hidden" name="productId" value="" />}
          {mode !== "local" && <p className="text-xs leading-5 text-muted-foreground">
            默认开启商品描述自动翻译，此开关由测试和正式环境共用。将写入名称、周期、美元价格、描述、权益、订单页地址和套餐标识。保留已有封面。不会发布到正式环境。
          </p>}
        </fieldset>
      </div>
    </div>
  </>;
}
