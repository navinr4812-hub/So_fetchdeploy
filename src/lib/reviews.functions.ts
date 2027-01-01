import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { timingSafeEqual } from "node:crypto";

// NOTE: the live table is "reviews" (id, image_url, status, created_at) —
// see supabase/migrations/20260703070000_create_reviews_table.sql.
// "status" is a text column, values "active" / "inactive" (not a boolean).
export interface ReviewRow {
  id: string;
  image_url: string;
  status: string;
  created_at: string;
}

function checkPassword(password: string) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) throw new Error("Admin password not configured");
  const a = Buffer.from(password);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new Error("Unauthorized");
  }
}

/** Public — list active reviews for the homepage gallery. */
export const listActiveReviews = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("reviews")
    .select("*")
    .eq("status", "active")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return { reviews: (data ?? []) as unknown as ReviewRow[] };
});

/** Admin — list all reviews regardless of status. */
export const adminListReviews = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ password: z.string() }).parse(input))
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("reviews")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return { reviews: (rows ?? []) as unknown as ReviewRow[] };
  });

export const adminCreateReview = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({
      password: z.string(),
      image_url: z.string().min(1),
    }).parse(input),
  )
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("reviews")
      .insert({ image_url: data.image_url, status: "active" })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return { review: row as unknown as ReviewRow };
  });

export const adminDeleteReview = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ password: z.string(), id: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("reviews").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

/**
 * One-time cleanup: older reviews had their photo stored as a raw base64
 * data: URI directly in the `image_url` column. That means every homepage
 * load shipped the full (often multi-MB) image inline inside the reviews
 * JSON response — un-cacheable by the browser, and a big chunk of dead
 * weight on every single page view. This finds any reviews still in that
 * shape, uploads the decoded bytes to Storage instead, and rewrites the row
 * to point at the resulting (small, cacheable) public URL. Safe to run more
 * than once — anything already migrated is skipped.
 */
export const adminMigrateLegacyReviewImages = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ password: z.string() }).parse(input))
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin.from("reviews").select("*");
    if (error) throw new Error(error.message);

    let migrated = 0;
    const failures: string[] = [];

    for (const row of (rows ?? []) as unknown as ReviewRow[]) {
      if (!row.image_url.startsWith("data:")) continue; // already a real URL
      try {
        const match = /^data:([^;]+);base64,(.+)$/.exec(row.image_url);
        if (!match) throw new Error("Unrecognized data URI");
        const [, contentType, b64] = match;
        const bytes = Buffer.from(b64, "base64");
        const ext = contentType.split("/")[1] || "jpg";
        const path = `reviews/${row.id}-${Date.now()}.${ext}`;
        const { error: upErr } = await supabaseAdmin.storage
          .from("product-images")
          .upload(path, bytes, { contentType, upsert: false, cacheControl: "31536000" });
        if (upErr) throw new Error(upErr.message);
        const { data: pub } = supabaseAdmin.storage.from("product-images").getPublicUrl(path);
        if (!pub?.publicUrl) throw new Error("Failed to resolve public URL");
        const { error: updErr } = await supabaseAdmin
          .from("reviews")
          .update({ image_url: pub.publicUrl })
          .eq("id", row.id);
        if (updErr) throw new Error(updErr.message);
        migrated += 1;
      } catch (e) {
        failures.push(`${row.id}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }

    return { migrated, failures };
  });
