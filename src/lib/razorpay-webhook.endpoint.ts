import { createHmac, timingSafeEqual } from "node:crypto";
import { markOrderPaid } from "./order-paid.server";

// Razorpay -> server payment notice. Covers buyers whose page closes after paying.
export default async function handler(input: any) {
  const request: Request = input?.req ?? input;
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return new Response("Webhook secret not configured", { status: 500 });

  const raw = await request.text();
  const expected = Buffer.from(createHmac("sha256", secret).update(raw).digest("hex"));
  const given = Buffer.from(request.headers.get("x-razorpay-signature") ?? "");
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
    return new Response("Invalid signature", { status: 401 });
  }

  const event = JSON.parse(raw);
  const payment = event?.payload?.payment?.entity;
  if ((event.event === "payment.captured" || event.event === "order.paid") && payment?.order_id) {
    await markOrderPaid(payment.order_id, payment.id);
  }
  return new Response("ok");
}
