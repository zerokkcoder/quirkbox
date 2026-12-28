import { plans } from "../src/config/plans.ts";
import { db } from "../src/lib/db.ts";
import { checkStore, sandboxClient } from "../src/features/billing/pancake.ts";
import { checkPlan } from "../src/features/billing/plan-sync.ts";

const client = sandboxClient();
if (!client) {
  console.error("未启用测试模式或缺少有效商户配置。未发起请求。");
  process.exitCode = 1;
} else {
  try {
    if (!await checkStore(client, null)) throw Error();
    for (const { name, usd, billing } of plans) {
      if (billing === "free") continue;
      const plan = await db.paidPlan.findUnique({ where: { name } });
      const period = billing === "annual" ? "yearly" : billing;
      if (!plan?.effects || plan.syncState !== "synced" || plan.remoteState !== "active" ||
        plan.amountMinor !== usd * 100 || plan.period !== period) {
        console.error(name, "请核对本地套餐的权益、同步状态、价格和周期。");
        process.exitCode = 1;
        continue;
      }
      const result = await checkPlan(plan);
      if (result.differences || result.remoteState !== "active") {
        console.error(name, result.differences || "Test 商品未启用。");
        process.exitCode = 1;
        continue;
      }
      const status = result.liveState === "blocked" ? "未开通生产权限，无生产版本" :
        result.liveState === "noKey" ? "已开通生产权限，无生产版本" : "已有生产版本，未核验生产内容";
      console.log(name, "USD", usd, period, "Test 商品匹配且已启用。", status);
    }
  } catch {
    console.error("只读核对失败，请检查网络、商户权限、商店和测试商品配置。");
    process.exitCode = 1;
  }
}
