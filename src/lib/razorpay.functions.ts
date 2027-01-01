import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createHmac, timingSafeEqual } from "node:crypto";
import { ADDONS_BY_ID, type AddonId } from "@/lib/addons";
import { shippingFor } from "@/lib/order-totals";

const addressSchema = z.object({
  line1: z.string().min(1).max(200),
  line2: z.string().max(200).optional().default(""),
  city: z.string().min(1).max(100),
  state: z.string().min(1).max(100),
  pincode: z.string().min(4).max(12),
  country: z.string().min(2).max(60).default("India"),
});

const productLineInputSchema = z.object({
  slug: z.string().min(1).max(200),
  qty: z.number().int().positive().max(99),
});

const addonIdSchema = z.enum(["fairy-lights", "gift-wrap", "handwritten-note"]);

const createOrderInput = z.object({
  customer: z.object({
    fullName: z.string().min(2).max(120),
    phone: z.string().min(7).max(20),
    email: z.string().email().max(200),
    address: addressSchema,
  }),
  products: z.array(productLineInputSchema).min(1).max(50),
  addons: z.array(addonIdSchema).max(10).optional().default([]),
  giftNote: z.string().trim().max(200).optional(),
});

export const createRazorpayOrder = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => createOrderInput.parse(input))
  .handler(async ({ data }) => {
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      throw new Error("Razorpay keys are not configured");
    }

    // Server-side price lookup — never trust client-supplied amounts/prices.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Aggregate quantities per slug (defensive against duplicate lines).
    const qtyBySlug = new Map<string, number>();
    for (const line of data.products) {
      qtyBySlug.set(line.slug, (qtyBySlug.get(line.slug) ?? 0) + line.qty);
    }
    const slugs = Array.from(qtyBySlug.keys());

    const { data: dbProducts, error: lookupError } = await supabaseAdmin
      .from("products")
      .select("slug, name, price, status")
      .in("slug", slugs);

    if (lookupError) {
      console.error("Failed to load products for pricing", lookupError);
      throw new Error("Failed to price order");
    }

    if (!dbProducts || dbProducts.length !== slugs.length) {
      throw new Error("One or more products are unavailable");
    }

    // products.price is stored in PAISE; add-on prices are in rupees.
    let subtotalPaise = 0;
    const verifiedProducts = dbProducts.map((p: { slug: string; status: string; price: number; name: string }) => {
      if (p.status !== "active") {
        throw new Error(`Product ${p.slug} is not available for purchase`);
      }
      const qty = qtyBySlug.get(p.slug)!;
      subtotalPaise += p.price * qty;
      return { slug: p.slug, name: p.name, qty, price: p.price };
    });

    // Resolve add-ons from the server-trusted catalogue (dedupe).
    const uniqueAddons = Array.from(new Set(data.addons ?? [])) as AddonId[];
    const verifiedAddons = uniqueAddons.map((id) => {
      const a = ADDONS_BY_ID[id];
      if (!a) throw new Error(`Unknown add-on: ${id}`);
      subtotalPaise += a.price * 100;
      return { slug: `addon:${a.id}`, name: `${a.name} (add-on)`, qty: 1, price: a.price * 100 };
    });

    // The client form requires this, but re-check server-side too — the
    // form check is trivially bypassable by calling this function directly.
    const giftNote = data.giftNote?.trim() || null;
    if (uniqueAddons.includes("handwritten-note") && !giftNote) {
      throw new Error("Add your handwritten note message before checking out.");
    }

    const shippingPaise = shippingFor(subtotalPaise / 100) * 100;
    const totalPaise = subtotalPaise + shippingPaise;

    if (totalPaise <= 0) {
      throw new Error("Invalid order total");
    }

    const receipt = `rcpt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    const res = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: totalPaise,
        currency: "INR",
        receipt,
        notes: {
          customer_name: data.customer.fullName,
          email: data.customer.email,
          phone: data.customer.phone,
        },
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      console.error("Razorpay create order failed", res.status, text);
      throw new Error("Failed to create Razorpay order");
    }

    const order = (await res.json()) as {
      id: string;
      amount: number;
      currency: string;
    };

    // Persist a pending order record with server-verified prices only.
    const { error: dbError } = await supabaseAdmin.from("orders").insert({
      razorpay_order_id: order.id,
      receipt,
      customer_name: data.customer.fullName,
      phone: data.customer.phone,
      email: data.customer.email,
      address: data.customer.address,
      products: [...verifiedProducts, ...verifiedAddons],
      amount: totalPaise,
      currency: "INR",
      payment_status: "created",
      gift_note: giftNote,
    });
    if (dbError) {
      console.error("Failed to persist order", dbError);
      throw new Error("Failed to persist order");
    }

    return {
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      key_id: keyId,
      receipt,
    };
  });

const verifyInput = z.object({
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

export const verifyRazorpayPayment = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => verifyInput.parse(input))
  .handler(async ({ data }) => {
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keySecret) throw new Error("Razorpay secret is not configured");

    const expected = createHmac("sha256", keySecret)
      .update(`${data.razorpay_order_id}|${data.razorpay_payment_id}`)
      .digest("hex");

    const a = Buffer.from(expected, "utf8");
    const b = Buffer.from(data.razorpay_signature, "utf8");
    const ok = a.length === b.length && timingSafeEqual(a, b);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    if (!ok) {
      await supabaseAdmin
        .from("orders")
        .update({
          payment_status: "signature_invalid",
          razorpay_payment_id: data.razorpay_payment_id,
          razorpay_signature: data.razorpay_signature,
          updated_at: new Date().toISOString(),
        })
        .eq("razorpay_order_id", data.razorpay_order_id)
        .neq("payment_status", "paid");
      return { success: false as const, error: "Invalid signature" };
    }

    const { markOrderPaid } = await import("./order-paid.server");
    const updated = await markOrderPaid(data.razorpay_order_id, data.razorpay_payment_id, data.razorpay_signature);

    return {
      success: true as const,
      internal_order_id: updated.id,
      customer_name: updated.customer_name,
      email: updated.email,
      amount: updated.amount,
    };
  });

export const markRazorpayOrderFailed = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        razorpay_order_id: z.string().min(1),
        reason: z.string().max(200).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Only allow transitioning unpaid ("created") orders. This prevents an
    // unauthenticated caller from reverting a paid order back to failed/cancelled.
    await supabaseAdmin
      .from("orders")
      .update({
        payment_status: data.reason === "modal_closed" ? "cancelled" : "failed",
        updated_at: new Date().toISOString(),
      })
      .eq("razorpay_order_id", data.razorpay_order_id)
      .eq("payment_status", "created");
    return { ok: true };
  });
