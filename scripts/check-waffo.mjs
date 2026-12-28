import { plans } from "../src/config/plans.ts";
import { db } from "../src/lib/db.ts";
import { checkStore, catalogClient, sandboxClient, storeId } from "../src/features/billing/pancake.ts";
import { checkPlan } from "../src/features/billing/plan-sync.ts";

const production = process.argv.includes("--production");
if (production) process.env.WAFFO_ENV = "production";
const client = production ? catalogClient("test") : sandboxClient();
const live = production && catalogClient("prod");
if (!client) {
  console.error("未启用测试模式或缺少有效商户配置。未发起请求。");
  process.exitCode = 1;
} else if (production && !live) {
  console.error("需要独立的 WAFFO_PROD_PRIVATE_KEY，不能复用 Test 私钥。未发起请求。");
  process.exitCode = 1;
} else {
  try {
    if (!await checkStore(client, null) || (live && !await checkStore(live, null))) throw Error();
    if (live) {
      const { data, errors } = await live.graphql.query({
        query: "query { stores { id storeWebhooks { channel url events testMode } } }",
      });
      const hooks = data?.stores.find(store => store.id === storeId)?.storeWebhooks;
      const hook = hooks?.find(item => item.channel === "http" && item.testMode === false &&
        item.url === "https://starrudder.cc/api/waffo/webhook");
      const required = ["order.completed", "refund.succeeded", "refund.failed", "chargeback.filed", "chargeback.updated"];
      if (errors?.length || !Array.isArray(hook?.events) || !required.every(event => hook.events.includes(event))) {
        console.error("请检查正式 HTTP 回调地址和回调事件，详见 DEPLOYMENT.md。");
        process.exitCode = 1;
      } else {
        console.log("正式回调地址及所需事件已配置，尚需验证实际投递。");
        if (hook.events.some(event => !required.includes(event))) console.warn("另有未支持的事件，请按 DEPLOYMENT.md 缩小事件范围。");
      }
    }
    const verified = [];
    for (const { name, usd, billing } of plans) {
      if (billing === "free") continue;
      const plan = await db.paidPlan.findUnique({ where: { name } });
      const period = billing;
      const synced = plan?.syncState === "synced" && plan.remoteState === "active";
      if (!plan?.effects || (!production && !synced) ||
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
      if (production) {
        if (!plan.hosting || plan.domains !== (name === "Pro" ? 1 : 3) || plan.clientSites !== (name === "Business") || plan.seoScans !== null) {
          console.error(name, "托管、域名、客户网站或 SEO 权益与定价页不符。");
          process.exitCode = 1;
        } else if (result.liveState !== "active") {
          console.error(name, "正式商品未通过核验，状态为", result.liveState);
          process.exitCode = 1;
        } else if (process.argv.includes("--build") && process.env.CHECKOUT_ENABLED === "true" &&
          (!synced || plan.liveState !== "active" || !plan.checkedAt || plan.differences)) {
          console.error(name, "请先在后台套餐管理中核对版本并确认无差异。");
          process.exitCode = 1;
        } else {
          verified.push({ plan, result });
          console.log(name, "USD", usd, period, "Test 和 Production 商品匹配且已启用。");
        }
        continue;
      }
      const status = result.liveState === "blocked" ? "未开通生产权限" :
        result.liveState === "noKey" ? "已开通生产权限，无生产版本" : "已开通生产权限，已有生产版本，未核验生产内容";
      console.log(name, "USD", usd, period, "Test 商品匹配且已启用。", status);
    }
    if (production && process.argv.includes("--save") && !process.exitCode && verified.length === 2) {
      await db.$transaction(verified.map(({ plan, result }) => db.paidPlan.update({
        where: { id: plan.id, updatedAt: plan.updatedAt, revision: plan.revision }, data: result,
      })));
      console.log("两档一次性商品核验结果已保存。");
    }
  } catch {
    console.error("核对失败，请检查网络、商户权限、商店和商品配置。");
    process.exitCode = 1;
  }
}
