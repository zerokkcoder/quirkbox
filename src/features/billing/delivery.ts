import type { Order } from "@prisma/client";
import { siteConfig } from "../../config/site.ts";
import { db } from "../../lib/db.ts";
import { sendMail } from "../account/server/mail.ts";
import { price } from "./money.ts";
import { proBundle, transactionScope } from "./pancake.ts";

type Receipt = Pick<Order, "id" | "environment" | "checkoutLocale" | "sku" | "currency" | "amountMinor">;

function resultUrl(order: Receipt) {
  const origin = order.environment === "LIVE" ? "https://starrudder.cc" : siteConfig.url;
  return new URL((order.checkoutLocale === "zh" ? "/zh" : "") + "/checkout/result?order=" + order.id, origin);
}

export function receipt(order: Receipt) {
  const zh = order.checkoutLocale === "zh";
  const plan = order.sku === proBundle.sku ? "Pro" : "Business";
  const url = resultUrl(order);
  const amount = price(order, zh ? "zh" : "en");
  if (order.environment === "LIVE") return {
    subject: zh ? "星舵工坊 · " + plan + " 订阅已确认" : "StarRudder · " + plan + " subscription confirmed",
    text: [zh ? plan + " 订阅付款 " + amount + " 已确认。" : "Your " + plan + " payment of " + amount + " was confirmed.",
      zh ? "请登录购买账号查看订单、权益和续费设置。" : "Sign in to review your order, benefits and renewal settings.",
      url.href, siteConfig.contact].join("\n\n"),
  };
  return {
    subject: zh ? "星舵工坊 · " + plan + " 测试订阅已确认" : "StarRudder · " + plan + " test subscription confirmed",
    text: [zh ? plan + " 测试付款 " + amount + " 已确认，未实际扣款。"
      : "Your " + plan + " test payment of " + amount + " was confirmed. No real charge was made.",
    zh ? "登录购买账号查看订单、特效授权或管理续费。测试订单不含商用许可。"
      : "Sign in with the purchasing account to review the order, check effect licenses or manage renewal. Test orders grant no commercial rights.",
    url.href, (zh ? "订单问题请附订单号发送邮件至 " : "For order support, include your order ID and email ") + siteConfig.contact].join("\n\n"),
  };
}

async function deliver(order: Receipt, message: { subject: string; text: string }) {
  const scope = transactionScope();
  if (!scope || order.environment !== scope.environment) return "unconfirmed";
  try {
    const to = order.environment === "LIVE"
      ? (await db.order.findFirst({ where: { ...scope, id: order.id, status: "PAID" },
          select: { user: { select: { email: true } } } }))?.user?.email
      : process.env.WAFFO_TEST_RECEIPT_TO?.trim();
    if (!to && order.environment === "SANDBOX") return "preview";
    if (!to || !/^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]+$/.test(to)) return "unconfirmed";
    await sendMail(to, message.subject, message.text);
    return "sent";
  } catch {
    // SMTP may have accepted the message before a timeout. Never retry an uncertain delivery blindly.
    return "unconfirmed";
  }
}

export async function deliverReceipts() {
  const scope = transactionScope();
  if (!scope) return;
  const where = { ...scope, receiptStatus: "queued" };
  const orders = await db.order.findMany({ where, orderBy: { createdAt: "asc" }, take: 20,
    select: { id: true, environment: true, sku: true, currency: true, amountMinor: true, checkoutLocale: true } });
  for (const order of orders) {
    const now = new Date();
    const claimed = await db.order.updateMany({ where: { ...where, id: order.id, status: "PAID", userId: { not: null },
      entitlements: { some: { resource: "seo-unlimited", revokedAt: null, startsAt: { lte: now }, expiresAt: { gt: now } } },
    }, data: { receiptStatus: "sending", receiptAt: now } });
    if (!claimed.count) {
      await db.order.updateMany({ where: { ...where, id: order.id, OR: [
        { status: { not: "PAID" } }, { userId: null },
        { entitlements: { none: { resource: "seo-unlimited", revokedAt: null, expiresAt: { gt: now } } } },
      ] }, data: { receiptStatus: "skipped", receiptAt: now } });
      continue;
    }

    const receiptStatus = await deliver(order, receipt(order));
    await db.order.update({ where: { id: order.id, receiptStatus: "sending" }, data: { receiptStatus, receiptAt: new Date() } });
  }
}

export async function resendReceipt(reference: string, actorId: string, requestId: string, reason: string) {
  const scope = transactionScope();
  if (!scope) return null;
  const claimed = await db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM \`Order\` WHERE id = ${reference} FOR UPDATE`;
    const order = await tx.order.findFirst({
      where: { id: reference, ...scope, status: "PAID", userId: { not: null },
        sku: { in: [proBundle.sku, "business-v1"] }, checkoutLocale: { in: ["en", "zh"] },
        receiptStatus: { in: ["preview", "sent", "unconfirmed"] } },
      select: { id: true, environment: true, sku: true, checkoutLocale: true, currency: true, amountMinor: true,
        payments: { where: { periodNumber: 1, status: "SUCCEEDED" }, select: { refundedMinor: true } } },
    });
    if (!order || !order.payments.length || order.payments[0].refundedMinor >= order.amountMinor) return null;
    const action = "RESEND_RECEIPT";
    const recent = await tx.adminAudit.findFirst({ where: { reference, action, OR: [
      { createdAt: { gte: new Date(Date.now() - 60000) } }, { result: "sending" },
    ] } });
    if (recent) return null;
    const audit = await tx.adminAudit.create({ data: { action, reference, actorId, reason, requestId, result: "sending" } });
    return { order, id: audit.id };
  });
  if (!claimed) return null;
  const result = await deliver(claimed.order, receipt(claimed.order));
  await db.adminAudit.update({ where: { id: claimed.id }, data: { result } });
  return result;
}

export function subscriptionNotice(order: Receipt, end: Date, kind: string) {
  const zh = order.checkoutLocale === "zh";
  const plan = order.sku === proBundle.sku ? "Pro" : "Business";
  const date = end.toISOString().slice(0, 10) + " UTC";
  const amount = price(order, zh ? "zh" : "en");
  const url = resultUrl(order);
  const [title, body] = kind === "notice.renewal"
    ? (zh ? ["即将续费", `预计在 ${date} 续费，金额 ${amount}。如需停止续费，请提前在订单中关闭。`]
      : ["Upcoming renewal", `Estimated charge on ${date}: ${amount}. Turn off renewal in your order before then to stop it.`])
    : kind === "notice.failed"
      ? (zh ? ["续费扣款未成功", `已付账期截止日为 ${date}。请核对付款方式，避免重复订阅。到期后服务暂停，付款确认后恢复。`]
        : ["Renewal payment failed", `Paid period end: ${date}. Check your payment method before subscribing again. Access stops at expiry until payment is confirmed.`])
      : kind === "notice.ending"
        ? (zh ? ["即将到期", `自动续费已关闭，授权将于 ${date} 到期。`]
          : ["Access ending soon", `Renewal is off. Access ends on ${date}.`])
        : (zh ? ["授权已到期", `本订单授权已于 ${date} 到期。请先查看订单状态，再决定是否重新订阅。`]
          : ["Access expired", `Access for this order ended on ${date}. Check your order before subscribing again.`]);
  if (order.environment === "LIVE") return {
    subject: (zh ? "星舵工坊 · " : "StarRudder · ") + plan + " · " + title,
    text: [body, url.href, siteConfig.contact].join("\n\n"),
  };
  return {
    subject: (zh ? "星舵工坊 · 测试 " : "StarRudder · Test ") + plan + " · " + title,
    text: [body, zh ? "测试订阅不会实际扣款。" : "Test subscriptions do not incur real charges.", url.href, siteConfig.contact].join("\n\n"),
  };
}

export async function deliverSubscriptionNotices(now = new Date()) {
  const scope = transactionScope();
  if (!scope) return;
  const yesterday = new Date(+now - 86400000);
  const soon = new Date(+now + 3 * 86400000);
  const orders = await db.order.findMany({
    where: { ...scope, status: "PAID", userId: { not: null }, subscriptionId: { not: null },
      checkoutLocale: { in: ["zh", "en"] }, sku: { in: [proBundle.sku, "business-v1"] },
      OR: [{ payments: { some: { status: "SUCCEEDED", periodEnd: { gte: yesterday, lte: soon } } } },
        { subscriptionStatus: "past_due", subscriptionUpdatedAt: { gte: yesterday } }] },
    select: { id: true, environment: true, updatedAt: true, checkoutLocale: true, sku: true, currency: true, amountMinor: true,
      subscriptionStatus: true, subscriptionUpdatedAt: true,
      payments: { where: { status: "SUCCEEDED" }, orderBy: { periodNumber: "desc" }, take: 1,
        select: { paymentRequestId: true, periodNumber: true, periodEnd: true, refundedMinor: true,
          events: { where: { eventType: { startsWith: "notice." } }, select: { eventType: true } } } },
      entitlements: { where: { resource: "seo-unlimited", revokedAt: null }, orderBy: { expiresAt: "desc" },
        take: 1, select: { period: true, expiresAt: true } },
    },
  });
  for (const order of orders) {
    const [payment] = order.payments;
    const [grant] = order.entitlements;
    const end = payment?.periodEnd;
    if (!end || !payment.periodNumber || payment.refundedMinor >= order.amountMinor ||
      grant?.period !== String(payment.periodNumber) || grant.expiresAt?.getTime() !== +end) continue;
    const status = order.subscriptionStatus;
    let kind: string | undefined;
    if (status === "past_due" && order.subscriptionUpdatedAt && order.subscriptionUpdatedAt >= yesterday &&
        (end > now || order.subscriptionUpdatedAt >= end)) kind = "notice.failed";
    else if (end <= now && end >= yesterday) kind = "notice.expired";
    else if (end > now && end <= soon && status === "active") kind = "notice.renewal";
    else if (end > now && end <= soon && status === "canceling") kind = "notice.ending";
    if (!kind || payment.events.some(e => e.eventType === kind)) continue;
    const eventId = kind + ":" + payment.paymentRequestId;
    const claimed = await db.$transaction(async tx => {
      const current = await tx.$queryRaw<{ updatedAt: Date }[]>`SELECT updatedAt FROM \`Order\` WHERE id = ${order.id} FOR UPDATE`;
      if (current[0]?.updatedAt.getTime() !== +order.updatedAt) return false;
      const result = await tx.paymentEvent.createMany({ skipDuplicates: true, data: [{ ...scope, eventId,
        eventType: kind, paymentRequestId: payment.paymentRequestId, providerStatus: "sending" }] });
      return result.count === 1;
    });
    if (!claimed) continue;
    const providerStatus = await deliver(order, subscriptionNotice(order, end, kind));
    await db.paymentEvent.updateMany({ where: { ...scope, eventId, providerStatus: "sending" },
      data: { providerStatus, processedAt: new Date() } });
  }
}
