// Permanent, standalone email utility. Deliberately has ZERO dependency on
// Razorpay or Supabase — callers are responsible for verifying payment and
// persisting the order *before* calling this. This module only sends email.
//
// All Resend initialization lives here. Nothing else in the codebase should
// construct its own Resend client for order-related email.

import { Resend } from "resend";

const ORDER_CONFIRMATION_SENDER = "hello@sofetch.in";

export interface OrderConfirmationEmailInput {
  customerName: string;
  customerEmail: string;
  orderId: string;
  /**
   * Order total in RUPEES (INR), e.g. 1500 for ₹1,500 — NOT paise.
   * Razorpay and the `orders` table store amounts in paise (paise = rupees
   * × 100), so convert (amount / 100) before calling this function.
   */
  amount: number;
  items?: { name: string; qty: number; price: number }[]; // price in paise
  address?: Record<string, string>;
  giftNote?: string | null;
  phone?: string;
}

function orderDetails({ items = [], address, giftNote }: OrderConfirmationEmailInput): string {
  const lines = items.map((i) => `${escapeHtml(i.name)} × ${i.qty}: ₹${((i.price * i.qty) / 100).toLocaleString("en-IN")}`);
  const to = address ? ["line1", "line2", "city", "state", "pincode"].map((k) => address[k]).filter(Boolean).join(", ") : "";
  return [
    lines.join("<br>"),
    to && `<b>Deliver to:</b> ${escapeHtml(to)}`,
    giftNote && `<b>Gift note:</b> ${escapeHtml(giftNote)}`,
  ].filter(Boolean).join("<br><br>");
}

let resendClient: Resend | null = null;

function getResendClient(): Resend {
  if (resendClient) return resendClient;

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error("RESEND_API_KEY is not configured in this environment.");
  }

  resendClient = new Resend(apiKey);
  return resendClient;
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// so fetch brand template — see /docs/brand for the full visual identity guide.
// Built as an email-safe HTML table (not flexbox/grid) because Outlook desktop
// renders with Word's engine, not a browser. The pastel stripe background and
// rounded corners are progressive enhancements behind inline styles; every
// element also carries a plain bgcolor/solid-color fallback so the email is
// still fully on-brand (just flatter) in clients that ignore the CSS.
// Exported so the temporary test-order-email route can send a preview of
// the *exact* real template instead of maintaining a second copy that could
// drift out of sync. Everything else in the codebase should still go
// through sendOrderConfirmationEmail() below, not call this directly.
export function buildOrderConfirmationHtml({
  customerName,
  orderId,
  amount,
  items,
  address,
  giftNote,
}: OrderConfirmationEmailInput): string {
  const name = escapeHtml(customerName);
  const id = escapeHtml(orderId);
  const total = amount.toLocaleString("en-IN", { maximumFractionDigits: 2 });

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>your so fetch order is confirmed</title>
</head>
<body style="margin:0; padding:0; background-color:#F0E6D6;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F0E6D6;">
<tr><td align="center" style="padding:24px 12px;">

  <table role="presentation" width="600" cellpadding="0" cellspacing="0"
    style="max-width:600px; width:100%; background-color:#FBF3E7;
    background-image: repeating-linear-gradient(18deg, #FBF3E7 0px, #FBF3E7 100px, #FCE4EC 100px, #FCE4EC 200px, #FFE3EF 200px, #FFE3EF 300px, #FCE4EC 300px, #FCE4EC 400px);
    font-family:'Poppins', Arial, sans-serif;">

    <!-- header -->
    <tr><td align="center" style="padding:38px 40px 0;">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td width="44" height="44" bgcolor="#FF4FA0" style="border-radius:15px; text-align:center; vertical-align:middle; font-size:20px; line-height:44px;">
          <span style="color:#FFFFFF;">&#9829;</span>
        </td>
        <td style="padding-left:10px; font-size:22px; font-weight:700; color:#2B2420; letter-spacing:-0.5px;">so fetch</td>
      </tr></table>
    </td></tr>

    <!-- hero -->
    <tr><td align="center" style="padding:22px 40px 6px;">
      <span style="display:inline-block; font-size:12px; font-weight:700; letter-spacing:0.5px; color:#2B2420; background-color:#FFC2DC; background-image:linear-gradient(120deg,#FFD9A8 0%, #FFB3D1 55%, #E8B6FF 100%); padding:7px 18px; border-radius:999px; margin-bottom:16px;">order confirmed &#10024;</span>
      <div style="font-size:28px; font-weight:700; color:#2B2420; letter-spacing:-0.5px; margin-bottom:10px;">thank you for your order!</div>
      <div style="font-size:14.5px; line-height:1.65; color:#2B2420; opacity:0.7; font-weight:400;">hi ${name}, thank you for choosing so fetch — we’ve received your payment. we’ll make your order by hand and ship it in 2–3 working days.</div>
    </td></tr>

    <!-- order card -->
    <tr><td style="padding:22px 40px 0;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#FFFFFF" style="background-color:#FFFFFF; border-radius:26px;">
        <tr><td style="padding:24px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td style="font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:1.2px; color:#FF4FA0;">order no.</td>
            </tr>
            <tr>
              <td style="font-size:15px; font-weight:700; color:#2B2420; padding-top:3px; padding-bottom:16px;">${id}</td>
            </tr>
          </table>
          <div style="border-top:1.5px dashed #FF4FA055; margin:4px 0 16px;"></div>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td style="font-size:16px; font-weight:700; color:#2B2420;">total</td>
              <td align="right" style="font-size:16px; font-weight:700; color:#2B2420;">&#8377;${total}</td>
            </tr>
          </table>
        </td></tr>
      </table>
    </td></tr>

    <tr><td style="padding:18px 40px 0; font-size:14px; line-height:1.6; color:#2B2420;">${orderDetails({ items, address, giftNote, customerName, customerEmail: "", orderId, amount })}</td></tr>

    <!-- reassurance -->
    <tr><td align="center" style="padding:26px 40px 8px;">
      <div style="font-size:14.5px; line-height:1.65; color:#2B2420; opacity:0.7; font-weight:400;">you can check progress on sofetch.in/track-order with your order number and email. if your gift arrives damaged or defective, email hello@sofetch.in within 48 hours of delivery with your order number and an unboxing video (start recording before you open the parcel). questions? just reply to this email.</div>
    </td></tr>

    <!-- footer -->
    <tr><td align="center" style="padding:30px 40px 40px;">
      <div style="border-top:1px solid #2B242020; margin-bottom:20px;"></div>
      <div style="font-size:13px; font-weight:700; color:#2B2420cc; margin-bottom:4px;">so fetch</div>
      <div style="font-size:11.5px; color:#2B242088; line-height:1.6;">handmade gifts for the people you care about</div>
      <div style="font-size:11.5px; color:#2B242088; margin-top:8px;">hello@sofetch.in</div>
    </td></tr>

  </table>

</td></tr>
</table>
</body>
</html>`;
}

export async function sendOrderConfirmationEmail(
  input: OrderConfirmationEmailInput,
): Promise<void> {
  const resend = getResendClient();

  let result: Awaited<ReturnType<Resend["emails"]["send"]>>;
  try {
    result = await resend.emails.send({
      from: ORDER_CONFIRMATION_SENDER,
      to: input.customerEmail,
      replyTo: ORDER_CONFIRMATION_SENDER,
      subject: "Your So Fetch order is confirmed 💐",
      html: buildOrderConfirmationHtml(input),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to send order confirmation email: ${message}`);
  }

  if (result.error) {
    throw new Error(
      `Failed to send order confirmation email: ${result.error.message ?? String(result.error)}`,
    );
  }
}

export async function sendOwnerOrderEmail(input: OrderConfirmationEmailInput): Promise<void> {
  const result = await getResendClient().emails.send({
    from: ORDER_CONFIRMATION_SENDER,
    to: process.env.ORDER_NOTIFY_EMAIL || ORDER_CONFIRMATION_SENDER,
    subject: `New paid order: ₹${input.amount.toLocaleString("en-IN")} from ${input.customerName}`,
    html: `<p>${escapeHtml(input.customerName)}, ${escapeHtml(input.phone ?? "")}, ${escapeHtml(input.customerEmail)}<br>Order ${escapeHtml(input.orderId)}</p><p>${orderDetails(input)}</p>`,
  });
  if (result.error) throw new Error(result.error.message);
}
