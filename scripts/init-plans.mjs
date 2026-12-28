import { readFile } from "node:fs/promises";
import { db } from "../src/lib/db.ts";

try {
  const plans = JSON.parse(await readFile(new URL("../prisma/plans.json", import.meta.url), "utf8"));
  const count = await db.$transaction(async tx => {
    let added = 0;
    for (const plan of plans) {
      const existing = await tx.paidPlan.findFirst({ where: { OR: [
        { id: plan.id }, { name: plan.name }, { productId: plan.productId },
      ] } });
      if (existing) {
        if (existing.id !== plan.id || existing.productId !== plan.productId) throw Error("Binding conflict");
        continue;
      }
      await tx.paidPlan.create({ data: { ...plan, syncState: "review" } });
      added++;
    }
    return added;
  });
  console.log("新增或切换套餐 " + count + " 个，其他套餐保持不变。");
} catch {
  console.error("套餐初始化失败，已回滚。请核对数据库连接、迁移和已有套餐绑定。");
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
