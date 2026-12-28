import { orderBenefits } from "../src/features/billing/benefits.ts";
import { accessEnd } from "../src/features/billing/fulfillment.ts";
import { db } from "../src/lib/db.ts";
import { catalogClient, cents, storeId, transactionScope } from "../src/features/billing/pancake.ts";
import { amount, readInquiry } from "../src/features/billing/reconcile.ts";

export async function firstPayment(id) {
  const scope = transactionScope();
  if (scope?.environment !== "LIVE") throw Error("Live processing required");
  if (typeof id !== "string" || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id)) throw Error("Invalid order");
  const order = await db.order.findFirst({ where: { ...scope, id }, include: {
    payments: { include: { events: true, _count: { select: { refunds: true, disputes: true } } } },
    entitlements: { where: { period: "1" } },
  } });
  const first = order?.payments[0];
  if (!first || order.payments.length !== 1 || first.periodNumber !== 1) throw Error("Expected first period");
  const client = catalogClient("prod");
  if (!client) throw Error("Missing production key");
  const { onetimeOrders, payments } = await readInquiry(client, id);
  const [remote] = onetimeOrders;
  const charges = payments.filter(p => p.status === "succeeded");
  const [charge] = charges;
  const now = new Date();
  const benefits = orderBenefits(order);
  if (!benefits) throw Error("Unknown order benefits");
  const granted = resource => order.entitlements.some(g => g.resource === resource && g.version === benefits.version &&
    !g.revokedAt && !g.suspended && +g.startsAt === +first.periodStart && +g.expiresAt === +first.periodEnd);
  return {
    "正式订单、购买账号和商品匹配": onetimeOrders.length === 1 && remote.testMode === false &&
      remote.storeId === storeId && remote.orderMerchantExternalId === id && !!order.userId &&
      remote.merchantProvidedBuyerIdentity === order.userId && !!order.providerOrderId && remote.id === order.providerOrderId &&
      remote.onetimeProduct?.id === order.priceVersion && remote.status === "completed",
    "授权期限有效": first.periodStart && first.periodEnd && first.periodStart <= now && first.periodEnd > now &&
      +first.periodEnd === accessEnd(order, first.periodStart)?.getTime(),
    "唯一成功扣款与订单金额一致": order.status === "PAID" && first.status === "SUCCEEDED" &&
      payments.length < 100 && charges.length === 1 && charge.testMode === false &&
      charge.orderMerchantExternalId === id && charge.orderId === order.providerOrderId &&
      !!first.providerId && charge.id === first.providerId && remote?.currency === "USD" && order.currency === "USD" &&
      amount(charge) === order.amountMinor && cents(charge.snapshotAmountDetails?.total) === order.amountMinor,
    "无退款或争议记录": first.refundedMinor === 0 && !first._count.refunds && !first._count.disputes &&
      charge?.refunds?.length === 0 && /^0(?:\.0{1,2})?$/.test(charge.refundedAmount?.display),
    "付款回调已处理": first.events.some(e => e.eventType === "order.completed" && e.processedAt &&
      e.providerStatus === "succeeded" && e.amountMinor === order.amountMinor && e.eventId === [storeId, e.eventType, first.providerId].join(":")),
    "无待处理事件": first.events.every(e => e.processedAt),
    "特效基础授权与账期一致": benefits.resources.every(granted),
    "SEO 不限次授权与账期一致": granted(benefits.seo),
    "确认邮件已交给 SMTP": order.receiptStatus === "sent" && !!order.receiptAt,
  };
}

if (import.meta.filename === process.argv[1]) {
  process.env.NODE_ENV ??= "production";
  try {
    const checks = await firstPayment(process.env.ORDER_ID);
    for (const [label, ok] of Object.entries(checks)) {
      console.log(ok ? "通过" : "未通过", label);
      if (!ok) process.exitCode = 1;
    }
  } catch {
    console.error("无法核验。请检查 ORDER_ID、正式环境与私钥、一次性订单、数据库及 Waffo 连接。");
    process.exitCode = 1;
  } finally {
    await db.$disconnect();
  }
}
