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
  const plan = order.sku === proBundle.sku ? "Pro" : order.sku === "business-v1" ? "Business" : "StarRudder";
  const url = resultUrl(order);
  const amount = price(order, zh ? "zh" : "en");
  if (order.environment === "LIVE") return {
    subject: zh ? "星舵工坊 · " + plan + " 购买已确认" : "StarRudder · " + plan + " purchase confirmed",
    text: [zh ? plan + " 付款 " + amount + " 已确认。" : "Your " + plan + " payment of " + amount + " was confirmed.",
      zh ? "请登录购买账号查看订单与使用权益。" : "Sign in to review your order and benefits.",
      url.href, siteConfig.contact].join("\n\n"),
  };
  return {
    subject: zh ? "星舵工坊 · " + plan + " 测试购买已确认" : "StarRudder · " + plan + " test purchase confirmed",
    text: [zh ? plan + " 测试付款 " + amount + " 已确认，未实际扣款。"
      : "Your " + plan + " test payment of " + amount + " was confirmed. No real charge was made.",
    zh ? "登录购买账号查看订单、特效授权和到期时间。测试订单不含商用许可。"
      : "Sign in with the purchasing account to review the order, check effect licenses and expiration dates. Test orders grant no commercial rights.",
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
        sku: { in: [proBundle.sku, "business-v1", "all-access-v1"] }, checkoutLocale: { in: ["en", "zh"] },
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
