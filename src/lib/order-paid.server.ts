import { supabaseAdmin } from "../integrations/supabase/client.server";
import { sendOrderConfirmationEmail, sendOwnerOrderEmail } from "./order-confirmation-email";

/** Marks an order paid. Emails go out only on the first transition, so the
 * browser callback and the Razorpay webhook can both call this safely. */
export async function markOrderPaid(razorpayOrderId: string, paymentId: string, signature?: string) {
  const cols = "id, customer_name, email, phone, amount, products, address, gift_note";
  const { data: rows, error } = await supabaseAdmin
    .from("orders")
    .update({
      payment_status: "paid",
      razorpay_payment_id: paymentId,
      ...(signature ? { razorpay_signature: signature } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("razorpay_order_id", razorpayOrderId)
    .neq("payment_status", "paid")
    .select(cols);
  if (error) throw new Error("Failed to update order");

  const first = rows?.[0];
  if (!first) {
    const { data, error: readError } = await supabaseAdmin
      .from("orders").select(cols).eq("razorpay_order_id", razorpayOrderId).single();
    if (readError) throw new Error("Failed to load order");
    return data as any;
  }

  const order = first as any;
  const email = {
    customerName: order.customer_name,
    customerEmail: order.email,
    orderId: order.id,
    amount: order.amount / 100,
    items: order.products,
    address: order.address,
    giftNote: order.gift_note,
    phone: order.phone,
  };
  const sent = await Promise.allSettled([sendOrderConfirmationEmail(email), sendOwnerOrderEmail(email)]);
  sent.forEach((r) => r.status === "rejected" && console.error("Order email failed", r.reason));
  return order;
}
