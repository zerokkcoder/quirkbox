import { createHash, sign } from "node:crypto";
import { db } from "../../lib/db.ts";
import { cents, merchantKey, transactionScope } from "./pancake.ts";
import { reconcile } from "./reconcile.ts";

export async function requestRefund(paymentRequestId: string, operatorId: string, display: unknown, input: unknown) {
  const scope = transactionScope();
  if (!scope) return "refundInvalid";
  const environment = scope.environment === "LIVE" ? "prod" : "test";
  const key = merchantKey(environment === "prod" ? process.env.WAFFO_PROD_PRIVATE_KEY : process.env.WAFFO_PRIVATE_KEY);
  const amountMinor = cents(display);
  const reason = typeof input === "string" ? input.trim() : "";
  if (!key || !amountMinor || !reason || reason.length > 255) return "refundInvalid";
  const where = { ...scope, paymentRequestId, status: "SUCCEEDED" as const, disputes: { none: {} } };
  const payment = await db.payment.findFirst({ where });
  if (!payment?.providerId || !payment.periodNumber || !/^PAY_[a-zA-Z0-9]{22}$/.test(payment.providerId)) return "refundInvalid";
  const periodNumber = payment.periodNumber;
  const paymentId = payment.providerId;
  const orderId = payment.orderId;
  // Verify the merchant environment and current charge before reserving a refund.
  if (await reconcile(orderId, operatorId) !== "orderChecked") return "refundReview";
  const refund = await db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM \`Order\` WHERE id = ${orderId} FOR UPDATE`;
    const current = await tx.payment.findFirst({ where: { ...where, providerId: paymentId }, include: { order: true } });
    if (!current || current.order.status !== "PAID" || current.order.currency !== "USD" ||
        current.refundedMinor || amountMinor > current.order.amountMinor ||
        await tx.payment.count({ where: { orderId, periodNumber: { gt: periodNumber } } }) ||
        await tx.refund.count({ where: { paymentRequestId, status: { in: ["PENDING", "SUCCEEDED"] } } })) return null;
    return tx.refund.create({ data: { ...scope, paymentRequestId, operatorId, amountMinor, reason } });
  });
  if (!refund) return "refundInvalid";

  // The SDK exposes only the customer ticket API. Merchant tickets use the signed REST endpoint.
  const path = "/v1/actions/refund-ticket/create-ticket";
  const ref = refund.refundRequestId;
  const body = JSON.stringify({ paymentId, reason, refundTicketMerchantExternalId: ref,
    requestedAmount: { amount: (amountMinor / 100).toFixed(2), currency: "USD" } });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const hash = createHash("sha256").update(body).digest("base64");
  const signature = sign("sha256", Buffer.from(["POST", path, timestamp, hash].join("\n")), key).toString("base64");
  try {
    const response = await fetch("https://api.waffo.ai" + path, {
      method: "POST", body, redirect: "error", signal: AbortSignal.timeout(10000), cache: "no-store",
      headers: { "Content-Type": "application/json", "X-Merchant-Id": scope.merchantId, "X-Timestamp": timestamp,
        "X-Signature": signature, "X-Idempotency-Key": ref },
    });
    if (response.headers.get("x-waffo-environment") !== environment) return "refundReview";
    if (!response.ok) {
      if ([400, 401, 403, 404, 422].includes(response.status)) {
        await db.refund.updateMany({ where: { refundRequestId: ref, status: "PENDING" }, data: { status: "FAILED" } });
        return "refundRejected";
      }
      return "refundReview";
    }
    const ticket = (await response.json()).data?.ticket;
    if (!ticket || ticket.subjectId !== paymentId || ticket.refundTicketMerchantExternalId !== ref ||
        !/^TKT_[a-zA-Z0-9]{22}$/.test(ticket.id)) return "refundReview";
    await db.refund.update({ where: { refundRequestId: ref }, data: { providerId: ticket.id } });
    return "refundSubmitted";
  } catch {
    // Leave the reservation in place until the signed callback or an inquiry confirms the result.
    return "refundReview";
  }
}
