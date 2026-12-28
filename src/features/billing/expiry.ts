import { Prisma } from "@prisma/client";
import { db } from "../../lib/db.ts";
import { sendMail } from "../account/server/mail.ts";
import { paidSeoPeriods } from "./orders.ts";
import { proBundle, transactionScope } from "./pancake.ts";

const day = 86400000;

export function expiryMessage(sku: string, locale: string, end: Date) {
  const zh = locale === "zh";
  const name = sku === proBundle.sku ? "Pro" : "Business";
  const time = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(end) + " UTC";
  const url = "https://starrudder.cc" + (zh ? "/zh" : "") + "/dashboard/orders#all-access-v1";
  return {
    subject: zh ? "星舵工坊 · " + name + " 即将到期" : "StarRudder · " + name + " expires soon",
    text: zh ? name + " 将于 " + time + " 到期，不会自动扣款。本期托管特效和 SEO 不限次权益届时结束。\n\n查看订单或购买永久授权：\n" + url
      : name + " expires on " + time + ". Hosted effects and unlimited SEO scans for this purchase end then. No automatic charge.\n\nReview your orders or purchase lifetime access:\n" + url,
  };
}

export function reminderFailure(error: unknown, attempts: number) {
  const code = error && typeof error === "object" && "responseCode" in error ? error.responseCode : null;
  if (typeof code !== "number" || code < 400 || code >= 600) return "unconfirmed";
  return code < 500 && attempts < 3 ? "retry" : "failed";
}

export async function deliverExpiryReminders() {
  const scope = transactionScope();
  if (!scope || process.env.EXPIRY_REMINDERS_ENABLED !== "true" ||
    (scope.environment === "LIVE" && process.env.SEND_REAL_EMAIL !== "true")) return;
  const now = new Date();
  const retryBefore = new Date(+now - 15 * 60000);
  await db.expiryReminder.updateMany({ where: { order: scope, status: "sending", updatedAt: { lt: retryBefore } },
    data: { status: "unconfirmed" } });
  for (const days of [1, 3, 7]) {
    const eligible = (at: Date) => Prisma.sql`${paidSeoPeriods(at)}
      AND o.environment = ${scope.environment} AND o.userId IS NOT NULL AND o.checkoutLocale IN ('zh','en')
      AND p.periodNumber = 1 AND p.periodEnd > ${new Date(+at + (days - 1) * day)}
      AND p.periodEnd <= ${new Date(+at + days * day)}`;
    const rows = await db.$queryRaw<{ id: string }[]>`SELECT o.id ${eligible(now)}
      AND NOT EXISTS (SELECT 1 FROM ExpiryReminder r WHERE r.orderId = o.id AND r.days = ${days}
        AND (r.status <> 'retry' OR r.updatedAt > ${retryBefore} OR r.attempts >= 3))
      ORDER BY p.periodEnd, o.id LIMIT 20`;
    for (const { id: orderId } of rows) {
      const key = { orderId, days };
      const where = { orderId_days: key };
      // Only the winner of the insert or conditional retry can contact SMTP.
      const created = await db.expiryReminder.createMany({ data: [{ ...key, status: "sending" }], skipDuplicates: true });
      if (!created.count && !(await db.expiryReminder.updateMany({
        where: { ...key, status: "retry", attempts: { lt: 3 }, updatedAt: { lte: retryBefore } },
        data: { status: "sending", attempts: { increment: 1 } },
      })).count) continue;
      const [order] = await db.$queryRaw<{ sku: string; locale: string; end: Date; email: string }[]>`
        SELECT o.sku, o.checkoutLocale AS locale, p.periodEnd AS end,
          (SELECT email FROM User WHERE id = o.userId) AS email ${eligible(new Date())} AND o.id = ${orderId}`;
      let status = "skipped";
      if (order && /^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]+$/.test(order.email)) {
        const message = expiryMessage(order.sku, order.locale, order.end);
        status = "preview";
        if (scope.environment === "LIVE") {
          try {
            await sendMail(order.email, message.subject, message.text);
            status = "sent";
          } catch (error) {
            status = reminderFailure(error, (await db.expiryReminder.findUniqueOrThrow({ where })).attempts);
          }
        }
      }
      await db.expiryReminder.update({ where, data: { status } });
    }
  }
}
