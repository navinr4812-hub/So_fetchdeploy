import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { timingSafeEqual } from "node:crypto";
import { checkRateLimit, getClientKey, resetRateLimit } from "@/lib/rate-limit";

// 8 failed attempts per 10 minutes, then a 15 minute lockout, per client IP.
// This is a first line of defense, not a guarantee — see the limitation
// note at the top of rate-limit.ts. Pair with Cloudflare-level rate
// limiting on /admin for real protection.
const LOGIN_LIMIT = { maxAttempts: 8, windowMs: 10 * 60 * 1000, lockoutMs: 15 * 60 * 1000 };

// Every wrong password against ANY admin endpoint counts against the same
// per-IP bucket, so a script can't dodge the lockout by hitting
// adminListOrders/adminUpdateOrder directly instead of adminLogin.
function checkPassword(password: string) {
  const key = `admin-auth:${getClientKey(getRequest())}`;
  const limited = checkRateLimit(key, LOGIN_LIMIT);
  if (!limited.allowed) {
    throw new Error(
      `Too many attempts. Try again in ${Math.ceil((limited.retryAfterSeconds ?? 60) / 60)} minute(s).`,
    );
  }

  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) throw new Error("Admin password not configured");
  const a = Buffer.from(password);
  const b = Buffer.from(expected);
  const ok = a.length === b.length && timingSafeEqual(a, b);

  if (!ok) throw new Error("Unauthorized");
  // Correct password: forgive this IP's prior failed attempts so a
  // legitimate admin isn't locked out after a couple of typos.
  resetRateLimit(key);
}

export const adminLogin = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ password: z.string().min(1).max(200) }).parse(input))
  .handler(async ({ data }) => {
    checkPassword(data.password);
    return { ok: true as const };
  });

export const adminListOrders = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ password: z.string() }).parse(input))
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("orders")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1000);
    if (error) throw new Error(error.message);
    return { orders: rows ?? [] };
  });

export const adminUpdateOrder = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        password: z.string(),
        id: z.string().uuid(),
        fulfillment_status: z.enum(["pending", "packed", "shipped", "delivered"]).optional(),
        notes: z.string().max(2000).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const patch: {
      updated_at: string;
      fulfillment_status?: string;
      notes?: string;
    } = { updated_at: new Date().toISOString() };
    if (data.fulfillment_status) patch.fulfillment_status = data.fulfillment_status;
    if (data.notes !== undefined) patch.notes = data.notes;
    const { error } = await supabaseAdmin.from("orders").update(patch).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });
