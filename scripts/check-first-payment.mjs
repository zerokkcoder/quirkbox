import { db } from "../src/lib/db.ts";
import { catalogClient, cents, proBundle, storeId, transactionScope } from "../src/features/billing/pancake.ts";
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
  const { subscriptionOrders, payments } = await readInquiry(client, id);
  const [sub] = subscriptionOrders;
  const charges = payments.filter(p => p.status === "succeeded");
  const [charge] = charges;
  const now = new Date();
  const granted = resource => order.entitlements.some(g => g.resource === resource && g.version === proBundle.version &&
    !g.revokedAt && !g.suspended && +g.startsAt === +first.periodStart && +g.expiresAt === +first.periodEnd);
  const delivered = (eventType, status) => first.events.some(e => e.eventType === eventType &&
    e.processedAt && e.providerStatus === status && (status === "active" || e.amountMinor === order.amountMinor));
  return {
    "正式订阅、购买账号和商品匹配": subscriptionOrders.length === 1 && sub.testMode === false &&
      sub.storeId === storeId && sub.orderMerchantExternalId === id && !!order.userId &&
      sub.merchantProvidedBuyerIdentity === order.userId && !!order.subscriptionId && sub.id === order.subscriptionId &&
      sub.subscriptionProduct?.id === order.priceVersion && sub.billingPeriod === order.billingPeriod &&
      ((order.sku === proBundle.sku && order.billingPeriod === "monthly") ||
        (order.sku === "business-v1" && order.billingPeriod === "yearly")),
    "首期有效且续费状态一致": sub?.currentPeriodNumber === 1 && sub.status === order.subscriptionStatus &&
      ["active", "canceling"].includes(sub.status) && sub.willRenew === (sub.status === "active") &&
      first.periodStart && first.periodEnd && first.periodStart <= now && first.periodEnd > now &&
      +first.periodStart === Date.parse(sub.currentPeriodStart?.slice(0, 10)) &&
      +first.periodEnd === Date.parse(sub.currentPeriodEnd?.slice(0, 10)),
    "唯一成功扣款与订单金额一致": order.status === "PAID" && first.status === "SUCCEEDED" &&
      payments.length < 100 && charges.length === 1 && charge.testMode === false && charge.periodNumber === 1 &&
      charge.orderMerchantExternalId === id && charge.orderId === order.subscriptionId &&
      !!first.providerId && charge.id === first.providerId && sub?.currency === "USD" && order.currency === "USD" &&
      amount(charge) === order.amountMinor && cents(charge.snapshotAmountDetails?.total) === order.amountMinor,
    "无退款或争议记录": first.refundedMinor === 0 && !first._count.refunds && !first._count.disputes &&
      charge?.refunds?.length === 0 && /^0(?:\.0{1,2})?$/.test(charge.refundedAmount?.display),
    "付款回调已处理": delivered("subscription.payment_succeeded", "succeeded"),
    "激活回调已处理": delivered("subscription.activated", "active"),
    "无待处理事件": first.events.every(e => e.processedAt),
    "六项特效授权与账期一致": proBundle.resources.every(granted),
    "SEO 不限次授权与账期一致": granted("seo-unlimited"),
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
    console.error("无法核验。请检查 ORDER_ID、正式环境与私钥、首期订单、数据库及 Waffo 连接。");
    process.exitCode = 1;
  } finally {
    await db.$disconnect();
  }
}
