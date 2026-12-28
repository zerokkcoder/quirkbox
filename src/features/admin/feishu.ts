import type { monitoring } from "./records";

export function feishuMonitor(webhook: string, read: typeof monitoring) {
  if (process.env.NODE_ENV !== "production") return;
  const sent = new Map<string, number>();
  let busy = false;
  return async function poll() {
    if (busy) return;
    busy = true;
    try {
      if (!/^https:\/\/open\.feishu\.cn\/open-apis\/bot\/v2\/hook\/[a-zA-Z0-9_-]+$/.test(webhook)) {
        console.error("Invalid FEISHU_WEBHOOK_URL");
        return;
      }
      const now = Date.now();
      const summary = await read("LIVE").catch(() => null);
      const counts: Record<string, number> = summary ? {
        ...summary.orders,
        签名缺失或无效: summary.failures.signature,
        其他支付回调失败: summary.failures.callback,
        托管脚本服务异常: summary.failures.embed,
      } : {};
      counts["监控查询失败，请检查数据库及迁移"] = summary ? 0 : 1;
      const lines = [];
      const due = [];
      for (const [label, count] of Object.entries(counts)) {
        if (!count) {
          sent.delete(label);
        } else if (now - (sent.get(label) ?? -Infinity) >= 3600000) {
          lines.push(label + " × " + count);
          due.push(label);
        }
      }
      if (!lines.length) return;
      const text = ["StarRudder 运营告警 · 生产运行",
        ...lines, "订单仅统计正式环境，后台仪表盘含测试订单 /admin/dashboard"].join("\n");
      const response = await fetch(webhook, {
        method: "POST", redirect: "error", signal: AbortSignal.timeout(8000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ msg_type: "text", content: { text } }),
      });
      if (!response.ok) throw Error();
      const result = await response.json();
      if ((result.code ?? result.StatusCode) !== 0) throw Error();
      for (const label of due) sent.set(label, now);
    } catch {
      console.error("Feishu alert failed. Check bot settings and network access.");
    } finally {
      busy = false;
    }
  };
}
