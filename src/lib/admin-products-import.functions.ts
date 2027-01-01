import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { timingSafeEqual } from "node:crypto";
import type { Database } from "@/integrations/supabase/types";
import type { SupabaseClient } from "@supabase/supabase-js";

// ── Auth helper (mirrors admin-products.functions.ts / admin-collections.functions.ts) ──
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

async function getSupabaseAdmin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}
type SupabaseAdmin = SupabaseClient<Database>;

// `collections` / `collection_products` aren't in the generated Supabase `Database`
// type yet (raw-SQL migration — same situation as admin-collections.functions.ts).
// This is a narrow, well-contained escape hatch used only for those two tables;
// every `products` query in this file stays fully typed.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type UntypedTable = { from: (table: string) => any };
function untyped(client: SupabaseAdmin): UntypedTable {
  return client as unknown as UntypedTable;
}

// ─────────────────────────────────────────────────────────────────────────────
// Column mapping — the 12 canonical target fields a CSV column can be mapped to.
// Shared with the client for the mapping-step UI, so this list is the single
// source of truth for labels everywhere (mapping UI, template download, etc).
// ─────────────────────────────────────────────────────────────────────────────
export const IMPORT_FIELDS = [
  "SKU",
  "Product Name",
  "Slug",
  "Category",
  "Price",
  "Description",
  "Why They'll Love It",
  "Perfect For",
  "Tags",
  "Collections",
  "Featured",
  "Stock Quantity",
] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number];

export const REQUIRED_IMPORT_FIELDS: ImportField[] = ["SKU", "Product Name", "Price"];

// Raw row shape sent from the client: every target field mapped to a plain CSV
// string (already remapped from whatever the source column was actually called).
// Keep this in sync with IMPORT_FIELDS above.
const RawImportRow = z.object({
  SKU: z.string().optional().default(""),
  "Product Name": z.string().optional().default(""),
  Slug: z.string().optional().default(""),
  Category: z.string().optional().default(""),
  Price: z.string().optional().default(""),
  Description: z.string().optional().default(""),
  "Why They'll Love It": z.string().optional().default(""),
  "Perfect For": z.string().optional().default(""),
  Tags: z.string().optional().default(""),
  Collections: z.string().optional().default(""),
  Featured: z.string().optional().default(""),
  "Stock Quantity": z.string().optional().default(""),
});

const MAX_ROWS = 5000;
const WRITE_CHUNK_SIZE = 200;
const LINK_CHUNK_SIZE = 500;
const MAX_LIST_ITEMS = 50;
const LIST_SPLIT_RE = /\r?\n|\|/;

const ImportRowsInput = z.object({
  password: PASSWORD,
  rows: z.array(RawImportRow).min(1, "No rows to import").max(MAX_ROWS),
});

// ─────────────────────────────────────────────────────────────────────────────
// Public result shapes (exported for the client to type preview/commit state)
// ─────────────────────────────────────────────────────────────────────────────
export type ImportRowAction = "create" | "update" | "failed";

export interface ImportPreviewRow {
  rowNumber: number;
  action: ImportRowAction;
  sku: string;
  name: string;
  slug: string;
  category: string | null;
  price: number; // paise
  stock_quantity: number;
  featured: boolean;
  tags: string[];
  collections: string[];
  errors: string[];
  warnings: string[];
}

export interface ImportSummary {
  total: number;
  created: number;
  updated: number;
  failed: number;
  duplicateInFile: number;
  newCollections: string[];
}

export interface ImportResult {
  summary: ImportSummary;
  rows: ImportPreviewRow[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Small parsing helpers
// ─────────────────────────────────────────────────────────────────────────────
function slugify(s: string) {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function splitList(raw: string, pattern: RegExp): string[] {
  return raw
    .split(pattern)
    .map((s) => s.trim())
    .filter(Boolean);
}

function parsePrice(raw: string): number | null {
  if (!raw) return null;
  const cleaned = raw
    .replace(/[₹,]/g, "")
    .replace(/\b(rs\.?|inr)/gi, "")
    .trim();
  if (!cleaned) return null;
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

function parseFeatured(raw: string): boolean | null {
  const v = raw.trim().toLowerCase();
  if (v === "") return false;
  if (["true", "1", "yes", "y"].includes(v)) return true;
  if (["false", "0", "no", "n"].includes(v)) return false;
  return null;
}

function parseStock(raw: string): number | null {
  const v = raw.trim();
  if (v === "") return 0;
  if (!/^\d+$/.test(v)) return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

// ─────────────────────────────────────────────────────────────────────────────
// Internal row model — carries everything needed for both preview and commit.
// ─────────────────────────────────────────────────────────────────────────────
interface CollectionRef {
  name: string; // display name (existing collection's canonical name, or as-typed for new ones)
  id?: string; // resolved once the collection exists (or is created during commit)
  isNew: boolean;
  isSmart: boolean;
}

interface RowResult {
  rowNumber: number;
  action: ImportRowAction;
  sku: string;
  name: string;
  slug: string;
  category: string | null;
  price: number;
  description: string | null;
  why: string[];
  perfect: string[];
  tags: string[];
  stock: number;
  featured: boolean;
  collectionNames: string[];
  collectionRefs: CollectionRef[];
  existingId?: string;
  errors: string[];
  warnings: string[];
}

type RawRow = z.infer<typeof RawImportRow>;

function parseRow(rowNumber: number, raw: RawRow): RowResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const get = (f: ImportField) => (raw[f] ?? "").trim();

  const sku = get("SKU");
  if (!sku) errors.push("SKU is required");
  else if (sku.length > 120) errors.push("SKU is too long (max 120 characters)");

  const name = get("Product Name");
  if (!name) errors.push("Product Name is required");
  else if (name.length > 200) errors.push("Product Name is too long (max 200 characters)");

  const slugInput = get("Slug");
  const slug = slugify(slugInput || name);
  if (name && !slug) {
    errors.push("Couldn't generate a valid slug from the product name — set one manually");
  }
  if (slug.length > 120) errors.push("Slug is too long (max 120 characters)");

  const category = get("Category") || null;
  if (category && category.length > 80) errors.push("Category is too long (max 80 characters)");

  const priceRaw = get("Price");
  const priceParsed = parsePrice(priceRaw);
  if (priceParsed === null) {
    errors.push(priceRaw ? `Invalid price "${priceRaw}"` : "Price is required");
  }

  const descriptionRaw = get("Description");
  const description = descriptionRaw || null;
  if (descriptionRaw.length > 5000) errors.push("Description is too long (max 5000 characters)");

  const why = splitList(raw["Why They'll Love It"] ?? "", LIST_SPLIT_RE);
  if (why.length > MAX_LIST_ITEMS) {
    errors.push(`Too many "Why They'll Love It" items (max ${MAX_LIST_ITEMS})`);
  }

  const perfect = splitList(raw["Perfect For"] ?? "", LIST_SPLIT_RE);
  if (perfect.length > MAX_LIST_ITEMS) {
    errors.push(`Too many "Perfect For" items (max ${MAX_LIST_ITEMS})`);
  }

  const tags = splitList(raw.Tags ?? "", /,/);
  if (tags.length > MAX_LIST_ITEMS) errors.push(`Too many tags (max ${MAX_LIST_ITEMS})`);

  const collectionNames = splitList(raw.Collections ?? "", /,/);
  for (const c of collectionNames) {
    if (c.length > 200) {
      errors.push(`Collection name "${c.slice(0, 40)}" is too long (max 200 characters)`);
    }
  }

  const featuredRaw = get("Featured");
  const featuredParsed = parseFeatured(featuredRaw);
  if (featuredParsed === null) {
    errors.push(`Invalid value for Featured: "${featuredRaw}" (use true/false, yes/no, or 1/0)`);
  }

  const stockRaw = get("Stock Quantity");
  const stockParsed = parseStock(stockRaw);
  if (stockParsed === null) {
    errors.push(`Invalid stock quantity "${stockRaw}" (use a whole number 0 or greater)`);
  }

  return {
    rowNumber,
    action: "create",
    sku,
    name,
    slug,
    category,
    price: priceParsed ?? 0,
    description,
    why,
    perfect,
    tags,
    stock: stockParsed ?? 0,
    featured: featuredParsed ?? false,
    collectionNames,
    collectionRefs: [],
    errors,
    warnings,
  };
}

type CollectionLookup = { id: string; name: string; slug: string; type: string };

async function validateRows(supabaseAdmin: SupabaseAdmin, rawRows: RawRow[]) {
  const results: RowResult[] = rawRows.map((raw, i) => parseRow(i + 1, raw));

  // ── In-file duplicate detection (SKU is the business key; slug is DB-unique) ──
  const seenSkus = new Map<string, number>();
  const seenSlugs = new Map<string, number>();
  for (const r of results) {
    if (r.sku) {
      const first = seenSkus.get(r.sku);
      if (first !== undefined) {
        r.errors.push(`Duplicate SKU — already used in row ${first} of this file`);
      } else {
        seenSkus.set(r.sku, r.rowNumber);
      }
    }
    if (r.slug) {
      const first = seenSlugs.get(r.slug);
      if (first !== undefined) {
        r.errors.push(`Duplicate slug "${r.slug}" — already used in row ${first} of this file`);
      } else {
        seenSlugs.set(r.slug, r.rowNumber);
      }
    }
  }

  // ── Look up existing products by SKU (match key) and slug (collision check) ──
  const allSkus = [...seenSkus.keys()];
  const allSlugs = [...seenSlugs.keys()];
  const existingById = new Map<string, { id: string; sku: string | null; slug: string }>();

  if (allSkus.length) {
    const { data, error } = await supabaseAdmin
      .from("products")
      .select("id, sku, slug")
      .in("sku", allSkus);
    if (error) throw new Error(`Couldn't look up existing products: ${error.message}`);
    for (const row of data ?? []) existingById.set(row.id, row);
  }
  if (allSlugs.length) {
    const { data, error } = await supabaseAdmin
      .from("products")
      .select("id, sku, slug")
      .in("slug", allSlugs);
    if (error) throw new Error(`Couldn't look up existing products: ${error.message}`);
    for (const row of data ?? []) existingById.set(row.id, row);
  }

  const existingBySku = new Map<string, { id: string; slug: string }>();
  const existingBySlug = new Map<string, { id: string; sku: string | null }>();
  for (const row of existingById.values()) {
    if (row.sku) existingBySku.set(row.sku, { id: row.id, slug: row.slug });
    existingBySlug.set(row.slug, { id: row.id, sku: row.sku });
  }

  const db = untyped(supabaseAdmin);
  const { data: collectionsData, error: colErr } = await db
    .from("collections")
    .select("id, name, slug, type");
  if (colErr) throw new Error(`Couldn't look up collections: ${colErr.message}`);

  const collectionsByKey = new Map<string, CollectionLookup>();
  for (const c of (collectionsData ?? []) as CollectionLookup[]) {
    collectionsByKey.set(c.name.trim().toLowerCase(), c);
    collectionsByKey.set(c.slug.trim().toLowerCase(), c);
    const k = slugify(c.name);
    if (k) collectionsByKey.set(k, c);
  }

  const newCollectionKeys = new Map<string, string>(); // slugified key -> display name

  for (const r of results) {
    const existing = r.sku ? existingBySku.get(r.sku) : undefined;

    const slugOwner = r.slug ? existingBySlug.get(r.slug) : undefined;
    if (slugOwner && slugOwner.sku !== r.sku) {
      const ownerLabel = slugOwner.sku ? ` (SKU ${slugOwner.sku})` : "";
      r.errors.push(`Slug "${r.slug}" is already used by another product${ownerLabel}`);
    }

    for (const name of r.collectionNames) {
      const found = collectionsByKey.get(name.toLowerCase()) ?? collectionsByKey.get(slugify(name));
      if (found) {
        if (found.type === "smart") {
          r.warnings.push(
            `"${found.name}" is a smart collection — it includes matching products automatically ` +
              `(by category, tags, price, or featured) and can't be assigned manually.`,
          );
          r.collectionRefs.push({ name: found.name, isNew: false, isSmart: true });
        } else {
          r.collectionRefs.push({ name: found.name, id: found.id, isNew: false, isSmart: false });
        }
      } else {
        const newKey = slugify(name);
        if (!newKey) {
          r.warnings.push(`Skipped collection "${name}" — couldn't derive a valid name`);
          continue;
        }
        if (!newCollectionKeys.has(newKey)) newCollectionKeys.set(newKey, name);
        r.warnings.push(`New collection "${name}" will be created`);
        r.collectionRefs.push({ name, isNew: true, isSmart: false });
      }
    }

    r.existingId = existing?.id;
    r.action = r.errors.length > 0 ? "failed" : existing ? "update" : "create";
  }

  return { results, collectionsByKey, newCollectionKeys };
}

// ─────────────────────────────────────────────────────────────────────────────
// Write phase — only ever called from the commit handler.
// ─────────────────────────────────────────────────────────────────────────────
async function writeResults(
  supabaseAdmin: SupabaseAdmin,
  results: RowResult[],
  collectionsByKey: Map<string, CollectionLookup>,
  newCollectionKeys: Map<string, string>,
) {
  const db = untyped(supabaseAdmin);

  // 1. Create any brand-new manual collections referenced in the file.
  if (newCollectionKeys.size > 0) {
    const rows = [...newCollectionKeys.entries()].map(([key, name]) => ({
      name,
      slug: key,
      type: "manual",
      status: "active",
      featured: false,
      display_order: 0,
    }));
    const { data: inserted, error } = await db
      .from("collections")
      .insert(rows)
      .select("id, name, slug, type");
    if (error) {
      const msg = `Couldn't create new collection(s): ${error.message}`;
      for (const r of results) {
        if (r.collectionRefs.some((c) => c.isNew)) r.warnings.push(msg);
      }
    } else {
      for (const c of (inserted ?? []) as CollectionLookup[]) {
        collectionsByKey.set(c.name.toLowerCase(), c);
        collectionsByKey.set(c.slug.toLowerCase(), c);
      }
      for (const r of results) {
        for (const ref of r.collectionRefs) {
          if (ref.isNew && !ref.id) {
            const created = collectionsByKey.get(slugify(ref.name));
            if (created) ref.id = created.id;
          }
        }
      }
    }
  }

  // 2. Create new products (batched).
  const toCreate = results.filter((r) => r.action === "create");
  const skuToId = new Map<string, string>();

  for (const batch of chunk(toCreate, WRITE_CHUNK_SIZE)) {
    const rows = batch.map((r) => ({
      slug: r.slug,
      name: r.name,
      sku: r.sku,
      price: r.price,
      description: r.description,
      why_they_love_it: r.why,
      perfect_for: r.perfect,
      category: r.category,
      tags: r.tags,
      stock_quantity: r.stock,
      featured: r.featured,
      status: "draft",
      images: [],
    }));
    const { data, error } = await supabaseAdmin.from("products").insert(rows).select("id, sku");
    if (error) {
      for (const r of batch) {
        r.action = "failed";
        r.errors.push(`Couldn't create product: ${error.message}`);
      }
    } else {
      for (const row of data ?? []) if (row.sku) skuToId.set(row.sku, row.id);
    }
  }

  // 3. Update existing products (batched). Only the columns below are sent, so
  // status/images/hero_image/compare_at on the existing row are left untouched —
  // Postgres only updates the columns present in the upsert payload on conflict.
  const toUpdate = results.filter((r) => r.action === "update");
  for (const batch of chunk(toUpdate, WRITE_CHUNK_SIZE)) {
    const rows = batch.map((r) => ({
      id: r.existingId!,
      slug: r.slug,
      name: r.name,
      sku: r.sku,
      price: r.price,
      description: r.description,
      why_they_love_it: r.why,
      perfect_for: r.perfect,
      category: r.category,
      tags: r.tags,
      stock_quantity: r.stock,
      featured: r.featured,
      updated_at: new Date().toISOString(),
    }));
    const { data, error } = await supabaseAdmin
      .from("products")
      .upsert(rows, { onConflict: "id" })
      .select("id, sku");
    if (error) {
      for (const r of batch) {
        r.action = "failed";
        r.errors.push(`Couldn't update product: ${error.message}`);
      }
    } else {
      for (const row of data ?? []) if (row.sku) skuToId.set(row.sku, row.id);
    }
  }

  // 4. Link products to manual collections (additive — never removes existing
  // memberships). Smart collections are skipped; they're rule-driven.
  const touchedCollectionIds = [
    ...new Set(
      results.flatMap((r) =>
        r.action === "failed"
          ? []
          : r.collectionRefs.filter((c) => !c.isSmart && c.id).map((c) => c.id!),
      ),
    ),
  ];

  const posCounters = new Map<string, number>();
  if (touchedCollectionIds.length > 0) {
    const { data: posRows, error: posErr } = await db
      .from("collection_products")
      .select("collection_id, position")
      .in("collection_id", touchedCollectionIds);
    if (!posErr) {
      for (const cid of touchedCollectionIds) posCounters.set(cid, 0);
      for (const row of (posRows ?? []) as Array<{ collection_id: string; position: number }>) {
        const cur = posCounters.get(row.collection_id) ?? 0;
        if (row.position + 1 > cur) posCounters.set(row.collection_id, row.position + 1);
      }
    }
  }

  const linkRows: Array<{
    collection_id: string;
    product_id: string;
    position: number;
    row: RowResult;
  }> = [];
  for (const r of results) {
    if (r.action === "failed") continue;
    const productId = skuToId.get(r.sku);
    if (!productId) continue;
    for (const ref of r.collectionRefs) {
      if (ref.isSmart || !ref.id) continue;
      const pos = posCounters.get(ref.id) ?? 0;
      posCounters.set(ref.id, pos + 1);
      linkRows.push({ collection_id: ref.id, product_id: productId, position: pos, row: r });
    }
  }

  for (const batch of chunk(linkRows, LINK_CHUNK_SIZE)) {
    const payload = batch.map(({ collection_id, product_id, position }) => ({
      collection_id,
      product_id,
      position,
    }));
    const { error } = await db
      .from("collection_products")
      .upsert(payload, { onConflict: "collection_id,product_id", ignoreDuplicates: true });
    if (error) {
      const affected = new Set(batch.map((b) => b.row));
      for (const r of affected) {
        r.warnings.push(
          `Product saved, but some collection links may not have saved: ${error.message}`,
        );
      }
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Shaping helpers for the public response
// ─────────────────────────────────────────────────────────────────────────────
function toPreviewRow(r: RowResult): ImportPreviewRow {
  return {
    rowNumber: r.rowNumber,
    action: r.action,
    sku: r.sku,
    name: r.name,
    slug: r.slug,
    category: r.category,
    price: r.price,
    stock_quantity: r.stock,
    featured: r.featured,
    tags: r.tags,
    collections: r.collectionRefs.map((c) => c.name),
    errors: r.errors,
    warnings: r.warnings,
  };
}

function buildSummary(results: RowResult[]): ImportSummary {
  let created = 0;
  let updated = 0;
  let failed = 0;
  let duplicateInFile = 0;
  const newCollections = new Set<string>();
  for (const r of results) {
    if (r.action === "create") created++;
    else if (r.action === "update") updated++;
    else failed++;
    if (r.errors.some((e) => e.startsWith("Duplicate SKU"))) duplicateInFile++;
    for (const c of r.collectionRefs) if (c.isNew) newCollections.add(c.name);
  }
  return {
    total: results.length,
    created,
    updated,
    failed,
    duplicateInFile,
    newCollections: [...newCollections],
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Server functions
// ─────────────────────────────────────────────────────────────────────────────

/** Dry run: validates + classifies every row (create/update/failed) without writing anything. */
export const adminPreviewProductImport = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => ImportRowsInput.parse(input))
  .handler(async ({ data }): Promise<ImportResult> => {
    checkPassword(data.password);
    const supabaseAdmin = await getSupabaseAdmin();
    const { results } = await validateRows(supabaseAdmin, data.rows);
    return { summary: buildSummary(results), rows: results.map(toPreviewRow) };
  });

/** Re-validates (in case anything changed since preview) then writes in batches. */
export const adminCommitProductImport = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => ImportRowsInput.parse(input))
  .handler(async ({ data }): Promise<ImportResult> => {
    checkPassword(data.password);
    const supabaseAdmin = await getSupabaseAdmin();
    const { results, collectionsByKey, newCollectionKeys } = await validateRows(
      supabaseAdmin,
      data.rows,
    );
    await writeResults(supabaseAdmin, results, collectionsByKey, newCollectionKeys);
    return { summary: buildSummary(results), rows: results.map(toPreviewRow) };
  });
