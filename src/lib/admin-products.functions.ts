import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { timingSafeEqual } from "node:crypto";

function checkPassword(password: string) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) throw new Error("Admin password not configured");
  const a = Buffer.from(password);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw new Error("Unauthorized");
  }
}

const PASSWORD = z.string().min(1).max(200);

const ProductInput = z.object({
  id: z.string().uuid().optional(),
  slug: z.string().min(1).max(120),
  name: z.string().min(1).max(200),
  sku: z.string().max(120).nullable().optional(),
  price: z.number().int().min(0),
  compare_at: z.number().int().min(0).nullable().optional(),
  description: z.string().max(5000).nullable().optional(),
  why_they_love_it: z.array(z.string()).default([]),
  perfect_for: z.array(z.string()).default([]),
  category: z.string().min(1, "Category is required").max(80),
  tags: z.array(z.string()).default([]),
  occasions: z.array(z.string()).default([]),
  stock_quantity: z.number().int().min(0).default(0),
  featured: z.boolean().default(false),
  best_seller: z.boolean().default(false),
  grand_gesture: z.boolean().default(false),
  status: z.enum(["draft", "active", "archived"]).default("draft"),
  images: z.array(z.string()).default([]),
  hero_image: z.string().nullable().optional(),
  hero_video_url: z.string().nullable().optional(),
});

export const adminListProducts = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ password: PASSWORD }).parse(input))
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("products")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return { products: rows ?? [] };
  });

export const adminUpsertProduct = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ password: PASSWORD, product: ProductInput }).parse(input),
  )
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const p = data.product;
    const row = {
      slug: p.slug,
      name: p.name,
      sku: p.sku ?? null,
      price: p.price,
      compare_at: p.compare_at ?? null,
      description: p.description ?? null,
      why_they_love_it: p.why_they_love_it,
      perfect_for: p.perfect_for,
      category: p.category,
      tags: p.tags,
      occasions: p.occasions,
      stock_quantity: p.stock_quantity,
      featured: p.featured,
      best_seller: p.best_seller,
      grand_gesture: p.grand_gesture,
      status: p.status,
      images: p.images,
      hero_image: p.hero_image ?? p.images[0] ?? null,
      hero_video_url: p.hero_video_url ?? null,
      updated_at: new Date().toISOString(),
    };
    if (p.id) {
      const { error } = await supabaseAdmin.from("products").update(row as never).eq("id", p.id);
      if (error) throw new Error(error.message);
      return { id: p.id };
    } else {
      const { data: ins, error } = await supabaseAdmin
        .from("products")
        .insert(row as never)
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      return { id: ins.id as string };
    }
  });

export const adminDeleteProduct = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ password: PASSWORD, id: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("products").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const adminBulkUpdateProducts = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        password: PASSWORD,
        ids: z.array(z.string().uuid()).min(1),
        status: z.enum(["draft", "active", "archived"]),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("products")
      .update({ status: data.status, updated_at: new Date().toISOString() })
      .in("id", data.ids);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const adminUploadProductImage = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        password: PASSWORD,
        filename: z.string().min(1).max(200),
        contentType: z.string().min(1).max(120),
        dataBase64: z.string().min(1),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const bytes = Buffer.from(data.dataBase64, "base64");
    const safe = data.filename.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safe}`;
    const { error: upErr } = await supabaseAdmin.storage
      .from("product-images")
      .upload(path, bytes, { contentType: data.contentType, upsert: false, cacheControl: "31536000" });
    if (upErr) throw new Error(upErr.message);
    const { data: pub } = supabaseAdmin.storage.from("product-images").getPublicUrl(path);
    if (!pub?.publicUrl) throw new Error("Failed to resolve public URL");
    return { url: pub.publicUrl, path };
  });

// Signed upload URL flow — used for videos (and any large file) so the bytes
// never travel through the server function body. createServerFn round-trips
// its arguments as a single JSON payload, which caps out well below the size
// of a typical phone video; sending base64-encoded video bytes through it was
// silently failing partway through. The client instead PUTs directly to
// Supabase Storage using the short-lived signed URL returned here.
export const adminCreateSignedUploadUrl = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        password: PASSWORD,
        filename: z.string().min(1).max(200),
        contentType: z.string().min(1).max(120).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const extensionByType: Record<string, string> = {
      "video/mp4": ".mp4",
      "video/webm": ".webm",
      "video/quicktime": ".mov",
      "video/x-m4v": ".m4v",
      "video/ogg": ".ogv",
    };
    const safeBase = data.filename.replace(/[^a-zA-Z0-9._-]/g, "_");
    const hasExtension = /\.[a-z0-9]{2,5}$/i.test(safeBase);
    const safe = hasExtension ? safeBase : `${safeBase}${extensionByType[data.contentType ?? ""] ?? ".mp4"}`;
    const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safe}`;
    const { data: signed, error } = await supabaseAdmin.storage
      .from("product-images")
      .createSignedUploadUrl(path);
    if (error || !signed) throw new Error(error?.message ?? "Failed to create signed upload URL");
    const { data: pub } = supabaseAdmin.storage.from("product-images").getPublicUrl(path);
    if (!pub?.publicUrl) throw new Error("Failed to resolve public URL");
    return { path: signed.path, token: signed.token, publicUrl: pub.publicUrl };
  });
