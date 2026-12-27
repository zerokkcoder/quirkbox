import { checkStore, sandboxClient, sandboxOffer } from "../src/features/billing/pancake.ts";

const client = sandboxClient();
if (!client) {
  console.error("未启用测试模式或缺少有效商户配置。未发起请求。");
  process.exitCode = 1;
} else {
  try {
    for (const sku of ["pro-v1", "business-v1"]) {
      const offer = await sandboxOffer(sku);
      if (!offer || !await checkStore(client, offer)) throw Error();
      console.log(sku, "商店、套餐版本、周期、价格和状态匹配。");
    }
  } catch {
    console.error("只读核对失败，请检查网络、商户权限、商店和测试商品配置。");
    process.exitCode = 1;
  }
}
