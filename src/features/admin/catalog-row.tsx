import type { PaidPlan } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { PreviewButton } from "@/features/effects/preview-button";
import { ChevronDown, Droplets, Flower2, PartyPopper, Snowflake, Sparkles, Sun } from "lucide-react";
import { ranges } from "@/features/effects/catalog";
import type { records } from "./records";

type Row = Awaited<ReturnType<typeof records>>["rows"][number];
const icons = { snow: Snowflake, "cherry-blossoms": Flower2, confetti: PartyPopper, "star-trail": Sparkles, fireworks: Sun, "glass-rain": Droplets };
export const rowClass = "grid grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-4 text-sm [overflow-wrap:anywhere] @3xl:grid-cols-[minmax(0,2fr)_minmax(0,1.1fr)_minmax(0,1.25fr)_7rem] @3xl:px-6 @max-3xl:[&>:first-child]:col-span-full [&:is(summary)]:cursor-pointer [&:is(summary)]:list-none [&:is(summary)]:hover:bg-muted/50";
export const badge = "inline-flex w-fit items-center rounded-md bg-muted px-2 py-1 text-xs font-medium text-muted-foreground data-[tone=good]:bg-emerald-500/10 data-[tone=good]:text-emerald-800 dark:data-[tone=good]:text-emerald-300 data-[tone=warn]:bg-destructive/10 data-[tone=warn]:text-destructive";
export const expand = <span className="inline-flex items-center gap-1 font-medium text-primary">
  <span className="group-open:hidden">展开</span><span className="hidden group-open:inline">收起</span>
  <ChevronDown aria-hidden size={16} className="group-open:rotate-180" />
</span>;
const fields = { density: "密度", speed: "速度", size: "尺寸", opacity: "不透明度", seed: "随机种子" };

const liveLabels: Record<string, string> = {
  blocked: "未开通生产权限", noKey: "缺少可用的独立生产密钥", ready: "待首次发布",
  unverified: "已发布，待核对", active: "已启用", inactive: "已停用",
};

export function CatalogRow({ item, edit, check, publish }: {
  check?: (plan: PaidPlan) => void; publish?: (plan: PaidPlan) => void; edit?: () => void; item: Extract<Row, { kind: "effect" | "plan" }> }) {
  if (item.kind === "plan") return (
    <details className="group text-sm">
      <summary className={rowClass}>
        <div><strong>{item.name}</strong>{item.plan && <p className="mt-1 text-xs text-muted-foreground">版本 {item.plan.revision}</p>}</div>
        <span className="font-medium tabular-nums">{item.billing}</span>
        <div className="grid gap-1">
          <span className={badge} data-tone={item.plan?.differences ? "warn" : item.status === "已同步" ? "good" : undefined}>{item.status}</span>
          {item.plan?.productId && <span className="text-xs">生产 · {liveLabels[item.plan.liveState ?? ""] ?? "待核对"}</span>}
        </div>
        {expand}
      </summary>
      <div className="grid gap-5 bg-muted/30 p-5 [overflow-wrap:anywhere] @3xl:grid-cols-[14rem_1fr]">
      <div>
        {item.plan?.productId && <p className="mt-1 break-all text-xs text-muted-foreground">Waffo · 版本 {item.plan.revision}<br />{item.plan.productId}</p>}
        {item.plan?.productId && <div className="mt-3 grid gap-1 text-xs leading-5">
          <strong>生产商品 · {liveLabels[item.plan.liveState ?? ""] ?? "待核对"}</strong>
          <span>测试商品 · {liveLabels[item.plan.remoteState ?? ""] ?? "待核对"}</span>
          <span>官网一次性购买开关 · {item.liveCheckoutSwitch ? "已开启" : "已关闭"}</span>
          {item.plan.differences && <span className="text-destructive">{item.plan.differences}</span>}
          {item.plan.checkedAt && <span className="text-muted-foreground">上次核对 {new Date(item.plan.checkedAt).toLocaleString("zh-CN")}</span>}
          {check && item.editable && <Button className="mt-1" size="sm" variant="outline" onClick={() => check(item.plan!)}>核对版本</Button>}
          {publish && item.plan.liveState === "ready" && item.plan.syncState === "synced" && item.plan.remoteState === "active" &&
            <Button size="sm" aria-haspopup="dialog" onClick={() => publish(item.plan!)}>发布到生产</Button>}
        </div>}
        {edit && <Button className="mt-3" size="sm" variant="outline" aria-haspopup="dialog" onClick={edit}>
          {item.plan ? "编辑套餐" : "配置套餐"}
        </Button>}
      </div>
      <div className="min-w-0 space-y-3 break-words">
        <div><h3 className="mb-1 font-medium">商品描述</h3>
          <p className="whitespace-pre-line leading-6 text-muted-foreground">{item.description}</p>
        </div>
        <div><h3 className="mb-2 font-medium">套餐权益</h3>
          {item.features.length ? <ul className="grid gap-x-5 gap-y-2 xl:grid-cols-2">
            {item.features.map((feature, i) => <li key={i} className="flex items-start gap-2 leading-6">
              <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-primary" />{feature}
            </li>)}
          </ul> : <p className="text-muted-foreground">暂无中文权益，翻译完成后请核对版本。</p>}
        </div>
      </div>
      </div>
    </details>
  );
  const Icon = item.tier === "demo" ? Sparkles : icons[item.slug];
  return (
    <details className="group text-sm">
      <summary className={rowClass}>
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl" style={{ backgroundColor: item.preview, color: item.defaults.color }}>
            <Icon aria-hidden />
          </span>
          <div><strong>{item.name.zh}</strong><p className="mt-1 text-xs text-muted-foreground">{item.slug}</p></div>
        </div>
        <span className={badge}>{item.tier === "demo" ? "仅演示" : item.tier === "free" ? "免费版" : "Pro"}</span>
        <span>v{item.version}</span>
        {expand}
      </summary>
      <dl className="grid grid-cols-2 gap-4 bg-muted/30 p-5 lg:grid-cols-3 xl:grid-cols-6">
        <div><dt className="text-muted-foreground">颜色</dt><dd>{item.defaults.color}</dd></div>
        {(Object.keys(fields) as (keyof typeof fields)[]).map(key => (
          <div key={key}><dt className="text-muted-foreground">{fields[key]}</dt>
            <dd>{item.defaults[key]} <span className="text-xs text-muted-foreground">({ranges[key].join("–")})</span></dd>
          </div>
        ))}
      </dl>
      <div className="px-5 pb-4 bg-muted/30">
        <PreviewButton item={item} locale="zh"><Icon />实时预览</PreviewButton>
      </div>
    </details>
  );
}
