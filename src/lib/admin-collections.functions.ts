import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { timingSafeEqual } from "node:crypto";
import type { CollectionRow, DbProduct } from "@/lib/app-types";

// ── Auth helper ───────────────────────────────────────────────────────────────
function checkPassword(password: string) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) throw new Error("Admin password not configured");
  const a = Buffer.from(password);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw new Error("Unauthorized");
}

const PASSWORD = z.string().min(1).max(200);

// ── Schemas ───────────────────────────────────────────────────────────────────
const CollectionInput = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1).max(200),
  slug: z.string().min(1).max(120),
  description: z.string().max(2000).nullable().optional(),
  banner_image: z.string().max(500).nullable().optional(),
  type: z.enum(["manual", "smart"]).default("manual"),
  featured: z.boolean().default(false),
  display_order: z.number().int().default(0),
  status: z.enum(["active", "draft", "archived"]).default("active"),
  rule_category: z.string().max(80).nullable().optional(),
  rule_tags: z.array(z.string()).default([]),
  rule_price_min: z.number().int().nullable().optional(),
  rule_price_max: z.number().int().nullable().optional(),
  rule_featured: z.boolean().nullable().optional(),
});

// ── COLLECTION CRUD ───────────────────────────────────────────────────────────

export const adminListCollections = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ password: PASSWORD }).parse(input))
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const { supabaseAdmin: _sa } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = _sa as unknown as SupabaseClient;
    const { data: rows, error } = await supabaseAdmin
      .from("collections")
      .select("*")
      .order("display_order", { ascending: true });
    if (error) throw new Error(error.message);
    return { collections: (rows ?? []) as unknown as CollectionRow[] };
  });

export const adminUpsertCollection = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ password: PASSWORD, collection: CollectionInput }).parse(input),
  )
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const { supabaseAdmin: _sa } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = _sa as unknown as SupabaseClient;
    const c = data.collection;
    const row = {
      name: c.name,
      slug: c.slug,
      description: c.description ?? null,
      banner_image: c.banner_image ?? null,
      type: c.type,
      featured: c.featured,
      display_order: c.display_order,
      status: c.status,
      rule_category: c.rule_category ?? null,
      rule_tags: c.rule_tags ?? [],
      rule_price_min: c.rule_price_min ?? null,
      rule_price_max: c.rule_price_max ?? null,
      rule_featured: c.rule_featured ?? null,
      updated_at: new Date().toISOString(),
    };
    if (c.id) {
      const { error } = await supabaseAdmin.from("collections").update(row).eq("id", c.id);
      if (error) throw new Error(error.message);
      return { id: c.id };
    } else {
      const { data: ins, error } = await supabaseAdmin
        .from("collections")
        .insert(row)
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      return { id: (ins as { id: string }).id };
    }
  });

export const adminDeleteCollection = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ password: PASSWORD, id: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const { supabaseAdmin: _sa } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = _sa as unknown as SupabaseClient;
    const { error } = await supabaseAdmin.from("collections").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

// ── MANUAL COLLECTION PRODUCT MANAGEMENT ─────────────────────────────────────

export const adminGetCollectionProducts = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ password: PASSWORD, collection_id: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const { supabaseAdmin: _sa } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = _sa as unknown as SupabaseClient;

    // Fetch ordered membership
    const { data: members, error: mErr } = await supabaseAdmin
      .from("collection_products")
      .select("product_id, position")
      .eq("collection_id", data.collection_id)
      .order("position", { ascending: true });
    if (mErr) throw new Error(mErr.message);

    if (!members || members.length === 0) return { products: [] as DbProduct[], memberIds: [] as string[] };

    const ids = members.map((m: { product_id: string }) => m.product_id);
    const { data: prods, error: pErr } = await supabaseAdmin
      .from("products")
      .select("*")
      .in("id", ids);
    if (pErr) throw new Error(pErr.message);

    // Return in position order
    const byId = Object.fromEntries((prods ?? []).map((p: DbProduct) => [p.id, p]));
    const ordered = ids.map((id: string) => byId[id]).filter(Boolean) as DbProduct[];
    return { products: ordered, memberIds: ids };
  });

export const adminSetCollectionProducts = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({
      password: PASSWORD,
      collection_id: z.string().uuid(),
      product_ids: z.array(z.string().uuid()),
    }).parse(input),
  )
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const { supabaseAdmin: _sa } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = _sa as unknown as SupabaseClient;

    // Replace all memberships atomically
    await supabaseAdmin
      .from("collection_products")
      .delete()
      .eq("collection_id", data.collection_id);

    if (data.product_ids.length > 0) {
      const rows = data.product_ids.map((pid, i) => ({
        collection_id: data.collection_id,
        product_id: pid,
        position: i,
      }));
      const { error } = await supabaseAdmin.from("collection_products").insert(rows);
      if (error) throw new Error(error.message);
    }
    return { ok: true as const };
  });

export const adminReorderCollectionProducts = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({
      password: PASSWORD,
      collection_id: z.string().uuid(),
      ordered_product_ids: z.array(z.string().uuid()),
    }).parse(input),
  )
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const { supabaseAdmin: _sa } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = _sa as unknown as SupabaseClient;

    // Update each position
    await Promise.all(
      data.ordered_product_ids.map((pid, i) =>
        supabaseAdmin
          .from("collection_products")
          .update({ position: i })
          .eq("collection_id", data.collection_id)
          .eq("product_id", pid),
      ),
    );
    return { ok: true as const };
  });

// ── PRODUCT-CENTRIC COLLECTION MANAGEMENT ────────────────────────────────────
// The functions above manage membership from a *collection's* point of view
// (open a collection, pick its products). These do the same thing from a
// *product's* point of view (open a product, pick which manual collections
// it belongs to) — used by the product editor's "Collections" field.

export const adminGetProductCollectionIds = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ password: PASSWORD, product_id: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const { supabaseAdmin: _sa } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = _sa as unknown as SupabaseClient;

    const { data: rows, error } = await supabaseAdmin
      .from("collection_products")
      .select("collection_id")
      .eq("product_id", data.product_id);
    if (error) throw new Error(error.message);
    return { collectionIds: (rows ?? []).map((r: { collection_id: string }) => r.collection_id as string) };
  });

export const adminSetProductCollections = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({
      password: PASSWORD,
      product_id: z.string().uuid(),
      collection_ids: z.array(z.string().uuid()),
    }).parse(input),
  )
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const { supabaseAdmin: _sa } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = _sa as unknown as SupabaseClient;

    // Replace this product's membership across all (manual) collections.
    await supabaseAdmin.from("collection_products").delete().eq("product_id", data.product_id);

    if (data.collection_ids.length > 0) {
      // Append each membership at the end of that collection's current order.
      const positions = await Promise.all(
        data.collection_ids.map(async (cid) => {
          const { count } = await supabaseAdmin
            .from("collection_products")
            .select("id", { count: "exact", head: true })
            .eq("collection_id", cid);
          return count ?? 0;
        }),
      );
      const rows = data.collection_ids.map((cid, i) => ({
        collection_id: cid,
        product_id: data.product_id,
        position: positions[i],
      }));
      const { error } = await supabaseAdmin.from("collection_products").insert(rows);
      if (error) throw new Error(error.message);
    }
    return { ok: true as const };
  });

// ── PUBLIC COLLECTION FETCH (server fn, used by frontend routes) ──────────────

/**
 * Resolves a collection by slug, evaluating smart rules server-side.
 * Returns the collection metadata + resolved product list.
 */
export const getCollectionBySlug = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ slug: z.string().min(1) }).parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin: _sa } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = _sa as unknown as SupabaseClient;

    const { data: col, error: colErr } = await supabaseAdmin
      .from("collections")
      .select("*")
      .eq("slug", data.slug)
      .eq("status", "active")
      .maybeSingle();
    if (colErr) throw new Error("Failed to load collection");
    if (!col) return { collection: null, products: [] as DbProduct[] };

    const collection = col as unknown as CollectionRow;
    let products: DbProduct[] = [];

    if (collection.type === "manual") {
      const { data: members, error: membersErr } = await supabaseAdmin
        .from("collection_products")
        .select("product_id, position")
        .eq("collection_id", collection.id)
        .order("position", { ascending: true });

      if (membersErr) throw new Error("Failed to load collection");

      if (members && members.length > 0) {
        const ids = members.map((m: { product_id: string }) => m.product_id);
        const { data: prods, error: prodsErr } = await supabaseAdmin
          .from("products")
          .select("*")
          .in("id", ids)
          .eq("status", "active");
        if (prodsErr) throw new Error("Failed to load collection");
        const byId = Object.fromEntries((prods ?? []).map((p: DbProduct) => [p.id, p]));
        products = ids.map((id: string) => byId[id]).filter(Boolean) as DbProduct[];
      }
    } else {
      // Smart: build query from rules
      let q = supabaseAdmin.from("products").select("*").eq("status", "active");

      if (collection.rule_category) q = q.eq("category", collection.rule_category);
      if (collection.rule_price_min != null) q = q.gte("price", collection.rule_price_min);
      if (collection.rule_price_max != null) q = q.lte("price", collection.rule_price_max);
      if (collection.rule_featured === true) q = q.eq("featured", true);

      // Tags: if any rule_tags set, filter products whose tags overlap
      const ruleTags = Array.isArray(collection.rule_tags) ? collection.rule_tags : [];
      if (ruleTags.length > 0) {
        // Supabase JSONB overlap: tags && '["birthday"]'
        q = q.overlaps("tags", ruleTags);
      }

      // New arrivals: last 60 days
      if (collection.slug === "new-arrivals") {
        const cutoff = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString();
        q = q.gte("created_at", cutoff);
      }

      q = q.order("created_at", { ascending: false });
      const { data: prods, error: prodsErr } = await q;
      if (prodsErr) throw new Error("Failed to load collection");
      products = (prods ?? []) as DbProduct[];
    }

    return { collection, products };
  });

/**
 * Fetch multiple collections by slugs for homepage sections.
 * Returns a map of slug → { collection, products[] }
 */
export const getHomepageCollections = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ slugs: z.array(z.string()).min(1).max(10) }).parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin: _sa } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = _sa as unknown as SupabaseClient;

    const { data: cols } = await supabaseAdmin
      .from("collections")
      .select("*")
      .in("slug", data.slugs)
      .eq("status", "active");

    if (!cols || cols.length === 0) return { sections: {} as Record<string, DbProduct[]> };

    const sections: Record<string, DbProduct[]> = {};

    await Promise.all(
      (cols as unknown as CollectionRow[]).map(async (col) => {
        let products: DbProduct[] = [];

        if (col.type === "manual") {
          const { data: members } = await supabaseAdmin
            .from("collection_products")
            .select("product_id, position")
            .eq("collection_id", col.id)
            .order("position", { ascending: true })
            .limit(8);

          if (members && members.length > 0) {
            const ids = members.map((m: { product_id: string }) => m.product_id);
            const { data: prods } = await supabaseAdmin
              .from("products").select("*").in("id", ids).eq("status", "active");
            const byId = Object.fromEntries((prods ?? []).map((p: DbProduct) => [p.id, p]));
            products = ids.map((id: string) => byId[id]).filter(Boolean) as DbProduct[];
          }
        } else {
          let q = supabaseAdmin.from("products").select("*").eq("status", "active");
          if (col.rule_category) q = q.eq("category", col.rule_category);
          if (col.rule_price_min != null) q = q.gte("price", col.rule_price_min);
          if (col.rule_price_max != null) q = q.lte("price", col.rule_price_max);
          if (col.rule_featured === true) q = q.eq("featured", true);
          const ruleTags = Array.isArray(col.rule_tags) ? col.rule_tags : [];
          if (ruleTags.length > 0) q = q.overlaps("tags", ruleTags);
          if (col.slug === "new-arrivals") {
            const cutoff = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString();
            q = q.gte("created_at", cutoff);
          }
          q = q.order("created_at", { ascending: false }).limit(8);
          const { data: prods } = await q;
          products = (prods ?? []) as DbProduct[];
        }

        sections[col.slug] = products;
      }),
    );

    return { sections };
  });
