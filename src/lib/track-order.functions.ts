import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { checkRateLimit, getClientKey } from "@/lib/rate-limit";
import { estimateDelivery } from "@/lib/delivery-estimate";

// Order lookup is unauthenticated by design (customers aren't logged in),
// so it's rate-limited to slow down anyone trying to enumerate orders by
// guessing order IDs. The order id is a UUID (hard to guess on its own),
// and we additionally require the email used at checkout as a second
// factor before returning anything.
const TRACK_LIMIT = { maxAttempts: 15, windowMs: 10 * 60 * 1000, lockoutMs: 15 * 60 * 1000 };

const trackOrderInput = z.object({
  orderId: z.string().trim().min(8).max(100),
  email: z.string().trim().email().max(200),
});

export const trackOrder = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => trackOrderInput.parse(input))
  .handler(async ({ data }) => {
    const key = `track-order:${getClientKey(getRequest())}`;
    const limited = checkRateLimit(key, TRACK_LIMIT);
    if (!limited.allowed) {
      throw new Error(
        `Too many attempts. Try again in ${Math.ceil((limited.retryAfterSeconds ?? 60) / 60)} minute(s).`,
      );
    }

    // Order IDs are UUIDs; anything else can't match, so fail fast without
    // hitting the DB or leaking whether the format itself was "close".
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const orderId = data.orderId.trim();
    if (!uuidPattern.test(orderId)) {
      return { found: false as const };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: order, error } = await supabaseAdmin
      .from("orders")
      .select("id, products, amount, currency, payment_status, fulfillment_status, address, created_at")
      .eq("id", orderId)
      .eq("email", data.email.trim().toLowerCase())
      .maybeSingle();

    if (error) {
      console.error("Failed to look up order", error);
      throw new Error("Something went wrong looking up your order. Please try again.");
    }

    if (!order || order.payment_status !== "paid") {
      // Same response whether the order doesn't exist, the email doesn't
      // match, or the order was never paid — don't tell a guesser which.
      return { found: false as const };
    }

    type OrderProductLine = { slug?: string; name?: string; qty?: number; price?: number };
    const products = Array.isArray(order.products) ? (order.products as OrderProductLine[]) : [];
    const address = order.address as { city?: string; pincode?: string } | null;

    // Estimated from the order's actual creation time, not "now" — so the
    // window shown here matches the promise the pincode checker made before
    // checkout instead of quietly shifting later on repeat visits.
    const window = address?.pincode ? estimateDelivery(address.pincode, new Date(order.created_at)) : null;

    return {
      found: true as const,
      order: {
        id: order.id,
        products,
        amount: order.amount,
        currency: order.currency,
        fulfillmentStatus: order.fulfillment_status,
        city: address?.city ?? null,
        createdAt: order.created_at,
        estimatedDelivery: window
          ? { from: window.from.toISOString(), to: window.to.toISOString() }
          : null,
      },
    };
  });
