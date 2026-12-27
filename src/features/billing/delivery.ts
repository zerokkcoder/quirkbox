import type { Order } from "@prisma/client";
import { siteConfig } from "../../config/site.ts";
import { db } from "../../lib/db.ts";
import { sendMail } from "../account/server/mail.ts";
import { price } from "./money.ts";
import { proBundle, sandboxMerchant } from "./pancake.ts";

type Receipt = Pick<Order, "id" | "checkoutLocale" | "sku" | "currency" | "amountMinor">;

export function receipt(order: Receipt) {
  const zh = order.checkoutLocale === "zh";
  const plan = order.sku === proBundle.sku ? "Pro" : "Business";
  const url = new URL((zh ? "/zh" : "") + "/checkout/result?order=" + order.id, siteConfig.url);
  const amount = price(order, zh ? "zh" : "en");
  return {
    subject: zh ? "星舵工坊 · " + plan + " 测试订阅已确认" : "StarRudder · " + plan + " test subscription confirmed",
    text: [zh ? plan + " 测试付款 " + amount + " 已确认，未实际扣款。"
      : "Your " + plan + " test payment of " + amount + " was confirmed. No real charge was made.",
    zh ? "登录购买账号查看订单、特效授权或管理续费。测试订单不含商用许可。"
      : "Sign in with the purchasing account to review the order, check effect licenses or manage renewal. Test orders grant no commercial rights.",
    url.href, (zh ? "订单问题请附订单号发送邮件至 " : "For order support, include your order ID and email ") + siteConfig.contact].join("\n\n"),
  };
}

export async function deliverReceipts() {
  const merchantId = sandboxMerchant();
  if (!merchantId) return;
  const where = { merchantId, environment: "SANDBOX" as const, receiptStatus: "queued" };
  const orders = await db.order.findMany({ where, orderBy: { createdAt: "asc" }, take: 20,
    select: { id: true, sku: true, currency: true, amountMinor: true, checkoutLocale: true } });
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

    const to = process.env.WAFFO_TEST_RECEIPT_TO?.trim();
    let receiptStatus = "preview";
    try {
      const { subject, text } = receipt(order);
      if (to) {
        if (!/^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]+$/.test(to)) throw Error("Invalid Test recipient");
        await sendMail(to, subject, text);
        receiptStatus = "sent";
      }
    } catch {
      // SMTP may have accepted the message before a timeout. Never retry an uncertain delivery blindly.
      receiptStatus = "unconfirmed";
    }
    await db.order.update({ where: { id: order.id, receiptStatus: "sending" }, data: { receiptStatus, receiptAt: new Date() } });
  }
}
