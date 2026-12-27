import { checkStore, sandboxClient, sandboxOffer } from "../src/features/billing/pancake.ts";

const client = sandboxClient();
if (!client) {
  console.error("未启用测试模式或缺少有效商户配置。未发起请求。");
  process.exitCode = 1;
} else {
  const offer = await sandboxOffer();
  try {
    if (!await checkStore(client, offer)) throw Error();
    console.log(offer ? "StarRudder 商店与 Pro 订阅的周期、价格和状态匹配。" : "StarRudder 商店匹配。未配置有效测试商品。");
  } catch {
    console.error("只读核对失败，请检查网络、商户权限、商店和测试商品配置。");
    process.exitCode = 1;
  }
}
