import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import {
  adminListProducts,
  adminUpsertProduct,
  adminDeleteProduct,
  adminBulkUpdateProducts,
  adminUploadProductImage,
  adminCreateSignedUploadUrl,
} from "@/lib/admin-products.functions";
import { supabase } from "@/integrations/supabase/client";
import {
  adminListCollections,
  adminGetProductCollectionIds,
  adminSetProductCollections,
} from "@/lib/admin-collections.functions";
import { adminLogin } from "@/lib/admin.functions";
import { OCCASIONS } from "@/lib/products";
import type { CollectionRow } from "@/lib/app-types";
import { prepareImageForUpload, blobToBase64 } from "@/lib/image-prep";
import { isVideoUrl } from "@/lib/media";

export const Route = createFileRoute("/admin_/products")({
  head: () => ({
    meta: [
      { title: "Products — Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: ProductsAdminPage,
  errorComponent: ({ error }) => (
    <div className="p-6 text-sm text-red-600">Error: {error.message}</div>
  ),
  notFoundComponent: () => <div className="p-6">Not found</div>,
});

const PW_KEY = "sofetch_admin_pw";

// ── Valid values the DB / storefront actually recognise ───────────────────────
// Sorted alphabetically — this is the single source of truth for the admin
// category dropdown, so it stays sorted here rather than being re-sorted
// per-usage.
const VALID_CATEGORIES = [
  "bouquets",
  "keychains",
  "plushie-bouquets",
  "plushies",
  "single-flowers",
] as const;

// Canonical occasions — single source of truth, shared with the storefront
// (src/lib/products.ts) so the admin panel can never offer an occasion that
// doesn't have a real page, or vice versa.

type Product = {
  id: string;
  slug: string;
  name: string;
  sku: string | null;
  price: number;
  compare_at: number | null;
  description: string | null;
  why_they_love_it: string[];
  perfect_for: string[];
  category: string | null;
  tags: string[];
  occasions: string[];
  stock_quantity: number;
  featured: boolean;
  best_seller: boolean;
  grand_gesture: boolean;
  status: "draft" | "active" | "archived";
  images: string[];
  hero_image: string | null;
  hero_video_url: string | null;
  created_at: string;
  updated_at: string;
};

function formatINR(paise: number) {
  return "₹" + (paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

function ProductsAdminPage() {
  const [pw, setPw] = useState<string | null>(null);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = sessionStorage.getItem(PW_KEY);
    if (saved) setPw(saved);
  }, []);
  if (!pw)
    return (
      <Login
        onAuth={(p) => {
          sessionStorage.setItem(PW_KEY, p);
          setPw(p);
        }}
      />
    );
  return (
    <ProductsDashboard
      password={pw}
      onLogout={() => {
        sessionStorage.removeItem(PW_KEY);
        setPw(null);
      }}
    />
  );
}

function Login({ onAuth }: { onAuth: (pw: string) => void }) {
  const login = useServerFn(adminLogin);
  const [val, setVal] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setLoading(true);
    try {
      await login({ data: { password: val } });
      onAuth(val);
    } catch {
      setErr("Incorrect password");
    } finally {
      setLoading(false);
    }
  }
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-sm flex-col justify-center p-6">
      <h1 className="mb-4 text-xl font-semibold">Admin sign in</h1>
      <form onSubmit={submit} className="space-y-3">
        <input
          type="password"
          autoFocus
          value={val}
          onChange={(e) => setVal(e.target.value)}
          placeholder="Password"
          className="w-full rounded-md border px-3 py-2 text-sm"
        />
        {err && <div className="text-sm text-red-600">{err}</div>}
        <button
          disabled={loading || !val}
          className="w-full rounded-md bg-charcoal px-3 py-2 text-sm font-medium text-cream disabled:opacity-50"
        >
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}

type Filter = "all" | "draft" | "active" | "archived";

function ProductsDashboard({ password, onLogout }: { password: string; onLogout: () => void }) {
  const listFn = useServerFn(adminListProducts);
  const listCollectionsFn = useServerFn(adminListCollections);
  const bulk = useServerFn(adminBulkUpdateProducts);
  const del = useServerFn(adminDeleteProduct);
  const [products, setProducts] = useState<Product[]>([]);
  const [collections, setCollections] = useState<CollectionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<Product | "new" | null>(null);

  async function refresh() {
    setLoading(true);
    try {
      const [res, colsRes] = await Promise.all([
        listFn({ data: { password } }),
        listCollectionsFn({ data: { password } }).catch(() => ({ collections: [] as CollectionRow[] })),
      ]);
      setProducts(res.products as Product[]);
      setCollections(colsRes.collections);
    } catch (e) {
      if ((e as Error).message === "Unauthorized") onLogout();
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Collect all tags currently in use across products — for autocomplete visibility
  const allExistingTags = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) for (const t of p.tags) set.add(t);
    return [...set].sort();
  }, [products]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return products.filter((p) => {
      if (filter !== "all" && p.status !== filter) return false;
      if (!term) return true;
      return (
        p.name.toLowerCase().includes(term) ||
        (p.category ?? "").toLowerCase().includes(term) ||
        (p.sku ?? "").toLowerCase().includes(term) ||
        p.slug.toLowerCase().includes(term) ||
        p.tags.some((t) => t.toLowerCase().includes(term))
      );
    });
  }, [products, q, filter]);

  // Stats
  const stats = useMemo(() => {
    const active = products.filter((p) => p.status === "active").length;
    const draft = products.filter((p) => p.status === "draft").length;
    const noStock = products.filter((p) => p.status === "active" && p.stock_quantity === 0).length;
    const featured = products.filter((p) => p.featured).length;
    return { total: products.length, active, draft, noStock, featured };
  }, [products]);

  function toggle(id: string) {
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  function toggleAll() {
    if (selected.size === filtered.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(filtered.map((p) => p.id)));
    }
  }

  async function bulkSet(status: "active" | "archived" | "draft") {
    if (!selected.size) return;
    await bulk({ data: { password, ids: [...selected], status } });
    setSelected(new Set());
    refresh();
  }

  return (
    <div className="min-h-screen bg-neutral-50">
      {/* Header */}
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <span className="font-semibold text-sm">So Fetch Admin</span>
            <nav className="flex items-center gap-3 text-sm">
              <Link to="/admin" className="text-neutral-500 hover:text-neutral-900">Orders</Link>
              <span className="font-medium text-neutral-900 border-b-2 border-neutral-900 pb-0.5">Products</span>
              <Link to="/admin/collections" className="text-neutral-500 hover:text-neutral-900">Collections</Link>
              <Link to="/admin/products/import" className="text-neutral-500 hover:text-neutral-900">Import CSV</Link>
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setEditing("new")}
              className="rounded-md bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white"
            >
              + Add product
            </button>
            <button onClick={onLogout} className="text-xs text-neutral-400 hover:text-neutral-700">
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-5 space-y-4">

        {/* Stats row */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <StatCard label="Total" value={stats.total} />
          <StatCard label="Active" value={stats.active} color="green" />
          <StatCard label="Draft" value={stats.draft} color="gray" />
          <StatCard label="Featured" value={stats.featured} color="blue" />
          <StatCard
            label="Active · No stock"
            value={stats.noStock}
            color={stats.noStock > 0 ? "red" : "gray"}
            hint={stats.noStock > 0 ? "These show on site but can't be bought" : undefined}
          />
        </div>

        {/* Tag transparency panel */}
        {allExistingTags.length > 0 && (
          <div className="rounded-lg border border-neutral-200 bg-white p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wide text-neutral-500">
                Tags in use ({allExistingTags.length}) — click to filter
              </span>
              <span className="text-[11px] text-neutral-400">
                Occasion tags drive smart collections
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {allExistingTags.map((t) => {
                const isOccasion = OCCASIONS.some((o) => o.slug === t);
                const count = products.filter((p) => p.tags.includes(t)).length;
                return (
                  <button
                    key={t}
                    onClick={() => setQ(t)}
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition ${
                      isOccasion
                        ? "bg-violet-100 text-violet-700 hover:bg-violet-200"
                        : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
                    }`}
                  >
                    {t}
                    <span className="ml-1 opacity-60">×{count}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Search + filter */}
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, SKU, category, tag…"
            className="min-w-[220px] flex-1 rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-sm"
          />
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as Filter)}
            className="rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-sm"
          >
            <option value="all">All ({products.length})</option>
            <option value="active">Active ({stats.active})</option>
            <option value="draft">Draft ({stats.draft})</option>
            <option value="archived">Archived</option>
          </select>
          {q && (
            <button
              onClick={() => setQ("")}
              className="text-xs text-neutral-400 hover:text-neutral-700"
            >
              Clear
            </button>
          )}
        </div>

        {/* Bulk actions */}
        {selected.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm">
            <span className="font-medium">{selected.size} selected</span>
            <button onClick={() => bulkSet("active")} className="rounded border px-2 py-1 text-xs hover:bg-green-50 hover:border-green-300 hover:text-green-700">
              → Active
            </button>
            <button onClick={() => bulkSet("draft")} className="rounded border px-2 py-1 text-xs hover:bg-neutral-100">
              → Draft
            </button>
            <button onClick={() => bulkSet("archived")} className="rounded border px-2 py-1 text-xs hover:bg-yellow-50 hover:border-yellow-300 hover:text-yellow-700">
              → Archive
            </button>
            <button onClick={() => setSelected(new Set())} className="ml-auto text-xs text-neutral-400 underline">
              Clear
            </button>
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
          <table className="w-full text-sm">
            <thead className="border-b border-neutral-100 bg-neutral-50 text-left text-xs uppercase tracking-wide text-neutral-500">
              <tr>
                <th className="w-8 px-3 py-2">
                  <input
                    type="checkbox"
                    checked={filtered.length > 0 && selected.size === filtered.length}
                    onChange={toggleAll}
                  />
                </th>
                <th className="w-12 px-3 py-2"></th>
                <th className="px-3 py-2">Product</th>
                <th className="px-3 py-2">Price</th>
                <th className="px-3 py-2">Category</th>
                <th className="px-3 py-2">Tags</th>
                <th className="px-3 py-2">Stock</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {loading && (
                <tr>
                  <td colSpan={9} className="px-3 py-8 text-center text-neutral-400">
                    Loading…
                  </td>
                </tr>
              )}
              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-3 py-8 text-center text-neutral-400">
                    {q ? `No products matching "${q}"` : "No products yet."}
                  </td>
                </tr>
              )}
              {filtered.map((p) => (
                <tr key={p.id} className={`hover:bg-neutral-50 ${selected.has(p.id) ? "bg-blue-50" : ""}`}>
                  <td className="px-3 py-2">
                    <input
                      type="checkbox"
                      checked={selected.has(p.id)}
                      onChange={() => toggle(p.id)}
                    />
                  </td>
                  <td className="px-3 py-2">
                    {p.hero_image ? (
                      <img src={p.hero_image} alt="" className="h-10 w-10 rounded object-cover" />
                    ) : (
                      <div className="h-10 w-10 rounded bg-neutral-100 flex items-center justify-center text-neutral-300 text-[10px]">
                        no img
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <div className="font-medium text-neutral-900">{p.name}</div>
                    <div className="text-[11px] text-neutral-400 font-mono">
                      {p.sku ? <span className="mr-2">{p.sku}</span> : null}
                      /{p.slug}
                    </div>
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <div>{formatINR(p.price)}</div>
                    {p.compare_at && p.compare_at > p.price && (
                      <div className="text-[11px] text-neutral-400 line-through">
                        {formatINR(p.compare_at)}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {p.category ? (
                      <span className="rounded bg-neutral-100 px-2 py-0.5 text-xs font-mono">
                        {p.category}
                      </span>
                    ) : (
                      <span className="text-xs text-red-400">⚠ none</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap gap-1 max-w-[200px]">
                      {p.tags.slice(0, 4).map((t) => {
                        const isOccasion = OCCASIONS.some((o) => o.slug === t);
                        return (
                          <span
                            key={t}
                            className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                              isOccasion
                                ? "bg-violet-100 text-violet-700"
                                : "bg-neutral-100 text-neutral-600"
                            }`}
                          >
                            {t}
                          </span>
                        );
                      })}
                      {p.tags.length > 4 && (
                        <span className="text-[10px] text-neutral-400">+{p.tags.length - 4}</span>
                      )}
                      {p.tags.length === 0 && (
                        <span className="text-[11px] text-neutral-300">none</span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {p.stock_quantity > 0 ? (
                      <span className={p.stock_quantity <= 3 ? "text-amber-600 font-medium" : ""}>
                        {p.stock_quantity}
                      </span>
                    ) : (
                      <span className="rounded bg-red-100 px-1.5 py-0.5 text-[11px] font-medium text-red-600">
                        0 — out
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <StatusBadge status={p.status} />
                    {p.featured && (
                      <span className="ml-1 rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-medium text-blue-700">
                        ★ feat
                      </span>
                    )}
                    {p.best_seller && (
                      <span className="ml-1 rounded bg-hotpink/10 px-1.5 py-0.5 text-[10px] font-medium text-hotpink">
                        best seller
                      </span>
                    )}
                    {p.grand_gesture && (
                      <span className="ml-1 rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-medium text-violet-700">
                        grand gesture
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    <button
                      onClick={() => setEditing(p)}
                      className="rounded border px-2 py-1 text-xs hover:bg-neutral-100"
                    >
                      Edit
                    </button>
                    <button
                      onClick={async () => {
                        if (!confirm(`Delete "${p.name}"?`)) return;
                        await del({ data: { password, id: p.id } });
                        refresh();
                      }}
                      className="ml-1 rounded border px-2 py-1 text-xs text-red-500 hover:bg-red-50"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>

      {editing && (
        <EditDrawer
          password={password}
          initial={editing === "new" ? null : editing}
          allExistingTags={allExistingTags}
          collections={collections}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            refresh();
          }}
        />
      )}
    </div>
  );
}

// ── Small components ──────────────────────────────────────────────────────────

function StatCard({
  label, value, color = "gray", hint,
}: {
  label: string;
  value: number;
  color?: "gray" | "green" | "blue" | "red";
  hint?: string;
}) {
  const colorMap = {
    gray: "text-neutral-900",
    green: "text-green-700",
    blue: "text-blue-700",
    red: "text-red-600",
  };
  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-3" title={hint}>
      <div className="text-xs text-neutral-500">{label}</div>
      <div className={`text-2xl font-semibold mt-0.5 ${colorMap[color]}`}>{value}</div>
      {hint && <div className="text-[10px] text-neutral-400 mt-0.5">{hint}</div>}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    active: "bg-green-100 text-green-700",
    draft: "bg-neutral-100 text-neutral-600",
    archived: "bg-amber-100 text-amber-700",
  };
  return (
    <span className={`rounded px-2 py-0.5 text-xs font-medium ${map[status] ?? "bg-neutral-100"}`}>
      {status}
    </span>
  );
}

function ImportantTagToggle({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
        active
          ? "border-blue-500 bg-blue-100 text-blue-700"
          : "border-neutral-300 text-neutral-500 hover:border-blue-400 hover:text-blue-600"
      }`}
    >
      {active ? "✓ " : ""}{label}
    </button>
  );
}

function slugify(s: string) {
  return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

// ── Tag input with autocomplete + occasion presets ────────────────────────────

function TagInput({
  tags,
  onChange,
  allExistingTags,
}: {
  tags: string[];
  onChange: (tags: string[]) => void;
  allExistingTags: string[];
}) {
  const [inputVal, setInputVal] = useState("");

  function addTag(raw: string) {
    const t = raw.trim().toLowerCase().replace(/\s+/g, "-");
    if (!t || tags.includes(t)) return;
    onChange([...tags, t]);
    setInputVal("");
  }

  function removeTag(t: string) {
    onChange(tags.filter((x) => x !== t));
  }

  const suggestions = inputVal.length >= 1
    ? allExistingTags.filter(
        (t) => t.includes(inputVal.toLowerCase()) && !tags.includes(t),
      ).slice(0, 6)
    : [];

  return (
    <div className="space-y-2">
      {/* Current tags */}
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {tags.map((t) => {
            const isOccasion = OCCASIONS.some((o) => o.slug === t);
            return (
              <span
                key={t}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  isOccasion ? "bg-violet-100 text-violet-700" : "bg-neutral-100 text-neutral-700"
                }`}
              >
                {t}
                <button
                  type="button"
                  onClick={() => removeTag(t)}
                  className="opacity-50 hover:opacity-100"
                >
                  ×
                </button>
              </span>
            );
          })}
        </div>
      )}

      {/* Free-text input */}
      <div className="relative">
        <input
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              addTag(inputVal);
            }
            if (e.key === "Backspace" && !inputVal && tags.length > 0) {
              removeTag(tags[tags.length - 1]);
            }
          }}
          placeholder="Add custom tag, press Enter or comma…"
          className="w-full rounded border border-neutral-300 px-3 py-1.5 text-sm"
        />
        {suggestions.length > 0 && (
          <div className="absolute left-0 top-full z-10 mt-1 w-full rounded-md border border-neutral-200 bg-white shadow-md">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onMouseDown={(e) => { e.preventDefault(); addTag(s); }}
                className="block w-full px-3 py-1.5 text-left text-sm hover:bg-neutral-50"
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Edit / create drawer ──────────────────────────────────────────────────────

function EditDrawer({
  password,
  initial,
  allExistingTags,
  collections,
  onClose,
  onSaved,
}: {
  password: string;
  initial: Product | null;
  allExistingTags: string[];
  collections: CollectionRow[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const upsert = useServerFn(adminUpsertProduct);
  const upload = useServerFn(adminUploadProductImage);
  const createUploadUrl = useServerFn(adminCreateSignedUploadUrl);
  const getProductCollections = useServerFn(adminGetProductCollectionIds);
  const setProductCollections = useServerFn(adminSetProductCollections);

  const [name, setName] = useState(initial?.name ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [sku, setSku] = useState(initial?.sku ?? "");
  const [priceRupees, setPriceRupees] = useState(initial ? String(initial.price / 100) : "");
  const [compareRupees, setCompareRupees] = useState(
    initial?.compare_at ? String(initial.compare_at / 100) : "",
  );
  const [description, setDescription] = useState(initial?.description ?? "");
  const [whyText, setWhyText] = useState((initial?.why_they_love_it ?? []).join("\n"));
  const [perfectText, setPerfectText] = useState((initial?.perfect_for ?? []).join("\n"));
  const [category, setCategory] = useState(initial?.category ?? "");
  const [tags, setTags] = useState<string[]>(initial?.tags ?? []);
  const [occasions, setOccasions] = useState<string[]>(initial?.occasions ?? []);
  const manualCollections = useMemo(() => collections.filter((c) => c.type === "manual"), [collections]);
  const [collectionIds, setCollectionIds] = useState<string[]>([]);
  const [collectionsLoading, setCollectionsLoading] = useState(!!initial?.id);

  useEffect(() => {
    if (!initial?.id) { setCollectionsLoading(false); return; }
    let cancelled = false;
    (async () => {
      try {
        const res = await getProductCollections({ data: { password, product_id: initial.id } });
        if (!cancelled) setCollectionIds(res.collectionIds);
      } finally {
        if (!cancelled) setCollectionsLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial?.id]);

  function toggleOccasion(slugVal: string) {
    setOccasions((prev) => {
      const next = prev.includes(slugVal) ? prev.filter((x) => x !== slugVal) : [...prev, slugVal];
      // Keep the Grand Gesture flag in sync with the occasion checkbox — a product
      // tagged "grand-gestures" here should also count as a Grand Gesture badge,
      // without needing to remember to flip both separately.
      if (slugVal === "grand-gestures") setGrandGesture(next.includes("grand-gestures"));
      return next;
    });
  }

  function toggleCollection(id: string) {
    setCollectionIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  const [stock, setStock] = useState(String(initial?.stock_quantity ?? 0));
  const [featured, setFeatured] = useState(!!initial?.featured);
  const [bestSeller, setBestSeller] = useState(!!initial?.best_seller);
  const [grandGesture, setGrandGesture] = useState(!!initial?.grand_gesture);
  const [status, setStatus] = useState<"draft" | "active" | "archived">(initial?.status ?? "draft");
  const [images, setImages] = useState<string[]>(initial?.images ?? []);
  const [heroImage, setHeroImage] = useState<string | null>(
    initial?.hero_image ?? initial?.images?.[0] ?? null,
  );
  const [heroVideo, setHeroVideo] = useState<string | null>(initial?.hero_video_url ?? null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Warn if active but no stock
  const stockWarn = status === "active" && parseInt(stock || "0", 10) === 0;

  function moveImage(idx: number, dir: -1 | 1) {
    setImages((arr) => {
      const next = [...arr];
      const j = idx + dir;
      if (j < 0 || j >= next.length) return arr;
      [next[idx], next[j]] = [next[j], next[idx]];
      return next;
    });
  }

  async function handleFiles(files: FileList | null) {
    if (!files || !files.length) return;
    setUploading(true);
    setErr(null);
    try {
      const uploaded: string[] = [];
      for (const f of Array.from(files)) {
        const isVideo = f.type.startsWith("video/") || /\.(mp4|webm|mov|m4v|ogv)$/i.test(f.name);
        if (isVideo) {
          // Videos bypass the server function body entirely — createServerFn
          // serialises its arguments as one JSON payload, which chokes on the
          // tens of MB a typical phone clip weighs in at. We ask the server
          // for a short-lived signed upload URL and PUT the raw bytes
          // straight to Supabase Storage from the browser.
          const { path, token, publicUrl } = await createUploadUrl({
            data: { password, filename: f.name, contentType: f.type || "video/mp4" },
          });
          const { error: upErr } = await supabase.storage
            .from("product-images")
            .uploadToSignedUrl(path, token, f, {
              contentType: f.type || "video/mp4",
              upsert: false,
            });
          if (upErr) throw new Error(upErr.message);
          uploaded.push(publicUrl);
        } else {
          const { blob, contentType } = await prepareImageForUpload(f);
          const b64 = await blobToBase64(blob);
          const res = await upload({
            data: {
              password,
              filename: f.name,
              contentType,
              dataBase64: b64,
            },
          });
          uploaded.push(res.url);
        }
      }
      setImages((arr) => {
        const next = [...arr, ...uploaded];
        if (!heroImage && next.find((u) => !isVideoUrl(u))) {
          setHeroImage(next.find((u) => !isVideoUrl(u))!);
        }
        if (!heroVideo) {
          const firstVideo = uploaded.find(isVideoUrl);
          if (firstVideo) setHeroVideo(firstVideo);
        }
        return next;
      });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setUploading(false);
    }
  }

  async function save() {
    if (uploading) {
      setErr("Please wait for the video upload to finish before saving.");
      return;
    }
    if (!category.trim()) {
      setErr("Category is required — pick exactly one before saving.");
      return;
    }
    setSaving(true);
    setErr(null);
    try {
      const finalSlug = slug.trim() || slugify(name);
      const priceNum = Math.round(Number(priceRupees || 0) * 100);
      const compareNum = compareRupees.trim()
        ? Math.round(Number(compareRupees) * 100)
        : null;
      const firstImage = images.find((u) => !isVideoUrl(u)) ?? null;
      const safeHero = heroImage && !isVideoUrl(heroImage) ? heroImage : firstImage;
      const firstVideo = images.find(isVideoUrl) ?? null;
      const safeHeroVideo = heroVideo && images.includes(heroVideo) ? heroVideo : firstVideo;
      const res = await upsert({
        data: {
          password,
          product: {
            id: initial?.id,
            slug: finalSlug,
            name: name.trim(),
            sku: sku.trim() || null,
            price: priceNum,
            compare_at: compareNum,
            description: description.trim() || null,
            why_they_love_it: whyText.split("\n").map((s) => s.trim()).filter(Boolean),
            perfect_for: perfectText.split("\n").map((s) => s.trim()).filter(Boolean),
            category: category.trim(),
            tags,
            occasions,
            stock_quantity: Math.max(0, parseInt(stock || "0", 10) || 0),
            featured,
            best_seller: bestSeller,
            grand_gesture: grandGesture,
            status,
            images,
            hero_image: safeHero,
            hero_video_url: safeHeroVideo,
          },
        },
      });
      const productId = initial?.id ?? res.id;
      if (productId) {
        await setProductCollections({ data: { password, product_id: productId, collection_ids: collectionIds } });
      }
      onSaved();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/40" onClick={onClose} />
      <div className="ml-auto flex h-full w-full max-w-2xl flex-col overflow-y-auto bg-white shadow-xl">
        {/* Drawer header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-white px-5 py-3">
          <h2 className="text-base font-semibold">
            {initial ? `Edit — ${initial.name}` : "New product"}
          </h2>
          <button onClick={onClose} className="text-sm text-neutral-400 hover:text-neutral-700">
            ✕ Close
          </button>
        </div>

        <div className="space-y-5 p-5">
          {err && (
            <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {err}
            </div>
          )}

          {stockWarn && (
            <div className="rounded border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700">
              ⚠ This product is set to <strong>Active</strong> but stock is <strong>0</strong>. It'll be visible on the site but customers won't be able to buy it.
            </div>
          )}

          {/* ── Core info ── */}
          <Section title="Core info">
            <Field label="Product name *">
              <input
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!initial && !slug) setSlug(slugify(e.target.value));
                }}
                className="w-full rounded border border-neutral-300 px-3 py-2 text-sm"
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Slug (URL)">
                <input
                  value={slug}
                  onChange={(e) => setSlug(slugify(e.target.value))}
                  className="w-full rounded border border-neutral-300 px-3 py-2 text-sm font-mono text-xs"
                  placeholder="auto-generated from name"
                />
              </Field>
              <Field label="SKU">
                <input
                  value={sku ?? ""}
                  onChange={(e) => setSku(e.target.value)}
                  className="w-full rounded border border-neutral-300 px-3 py-2 text-sm font-mono text-xs"
                  placeholder="e.g. BQ-BLUSH-001"
                />
              </Field>
            </div>
          </Section>

          {/* ── Pricing ── */}
          <Section title="Pricing">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Price (₹) *">
                <input
                  type="number"
                  step="0.01"
                  value={priceRupees}
                  onChange={(e) => setPriceRupees(e.target.value)}
                  className="w-full rounded border border-neutral-300 px-3 py-2 text-sm"
                  placeholder="1299"
                />
              </Field>
              <Field label="Compare-at price (₹)">
                <input
                  type="number"
                  step="0.01"
                  value={compareRupees}
                  onChange={(e) => setCompareRupees(e.target.value)}
                  className="w-full rounded border border-neutral-300 px-3 py-2 text-sm"
                  placeholder="Shows as crossed-out original price"
                />
              </Field>
            </div>
            <p className="text-[11px] text-neutral-400">
              Compare-at shows as a strikethrough on the product page. Leave blank if no sale.
            </p>
          </Section>

          {/* ── Category & Tags ── */}
          <Section title="Category">
            <Field label="Category (exactly one — required)">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={`w-full rounded border bg-white px-3 py-2 text-sm ${
                  category ? "border-neutral-300" : "border-red-300"
                }`}
              >
                <option value="">— choose category —</option>
                {VALID_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              {!category && (
                <p className="mt-1 text-[11px] text-red-500">
                  Required — a product with no category won't appear on any category page,
                  and won't save until this is set.
                </p>
              )}
              <p className="mt-1 text-[11px] text-neutral-400">
                A product belongs to exactly one category. This is what powers /bouquets,
                /plushies, /keychains, /plushie-bouquets and /single-flowers.
              </p>
            </Field>
          </Section>

          <Section title="Occasions">
            <Field label="When is this gifted for? (pick any that apply)">
              <div className="flex flex-wrap gap-1.5">
                {OCCASIONS.map((o) => {
                  const active = occasions.includes(o.slug);
                  return (
                    <button
                      key={o.slug}
                      type="button"
                      onClick={() => toggleOccasion(o.slug)}
                      className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                        active
                          ? "border-hotpink bg-hotpink/10 text-hotpink"
                          : "border-neutral-300 text-neutral-500 hover:border-hotpink/50 hover:text-hotpink"
                      }`}
                    >
                      {active ? "✓ " : ""}{o.label}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1 text-[11px] text-neutral-400">
                Drives the storefront's /occasion/&lt;slug&gt; pages directly. This list is the
                same one those pages use, so a product tagged here always shows up there —
                nothing else to keep in sync. Toggling "Grand Gesture" here also flips the
                Grand Gesture badge below, and vice versa.
              </p>
            </Field>
          </Section>

          <Section title="Collections">
            <Field label="Manually-curated collections this product belongs to">
              {collectionsLoading ? (
                <p className="text-xs text-neutral-400">Loading current collections…</p>
              ) : manualCollections.length === 0 ? (
                <p className="text-xs text-neutral-400">
                  No manual collections exist yet — create one on the Collections page first.
                  (Smart collections auto-include products by rule and aren't listed here.)
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {manualCollections.map((c) => {
                    const active = collectionIds.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => toggleCollection(c.id)}
                        className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                          active
                            ? "border-violet-500 bg-violet-100 text-violet-700"
                            : "border-neutral-300 text-neutral-500 hover:border-violet-400 hover:text-violet-600"
                        }`}
                      >
                        {active ? "✓ " : ""}{c.name}
                      </button>
                    );
                  })}
                </div>
              )}
              <p className="mt-1 text-[11px] text-neutral-400">
                Smart collections (Best Sellers, Under ₹999, etc.) include products automatically
                based on category/price/featured — nothing to set here for those.
              </p>
            </Field>
          </Section>

          <Section title="Tags">
            <Field label="Internal tags (search & organization only — not occasions)">
              <TagInput
                tags={tags}
                onChange={setTags}
                allExistingTags={allExistingTags}
              />
            </Field>
          </Section>

          {/* ── Inventory & visibility ── */}
          <Section title="Inventory & visibility">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Stock quantity">
                <input
                  type="number"
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="w-full rounded border border-neutral-300 px-3 py-2 text-sm"
                />
              </Field>
              <Field label="Status">
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as "draft" | "active" | "archived")}
                  className="w-full rounded border border-neutral-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="draft">Draft</option>
                  <option value="active">Active</option>
                  <option value="archived">Archived</option>
                </select>
              </Field>
            </div>
          </Section>

          <Section title="Important tags">
            <Field label="Special badges — each is independent, set any combination">
              <div className="flex flex-wrap gap-1.5">
                <ImportantTagToggle
                  active={featured}
                  onClick={() => setFeatured((v) => !v)}
                  label="Featured"
                />
                <ImportantTagToggle
                  active={bestSeller}
                  onClick={() => setBestSeller((v) => !v)}
                  label="Best Seller"
                />
                <ImportantTagToggle
                  active={grandGesture}
                  onClick={() =>
                    setGrandGesture((v) => {
                      const next = !v;
                      setOccasions((prev) =>
                        next
                          ? prev.includes("grand-gestures") ? prev : [...prev, "grand-gestures"]
                          : prev.filter((x) => x !== "grand-gestures"),
                      );
                      return next;
                    })
                  }
                  label="Grand Gesture"
                />
              </div>
              <p className="mt-1 text-[11px] text-neutral-400">
                Featured — appears in featured sections/collections. Best Seller — powers
                the /best-sellers page. Grand Gesture — kept in sync with the "grand-gestures"
                occasion above (toggling either one toggles both). Featured and Best Seller
                are still independent of everything else.
              </p>
            </Field>
          </Section>

          {/* ── Description ── */}
          <Section title="Description & selling points">
            <Field label="Description">
              <textarea
                value={description ?? ""}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                className="w-full rounded border border-neutral-300 px-3 py-2 text-sm"
                placeholder="Short paragraph shown on the product page."
              />
            </Field>
            <Field label="Why they'll love it (one point per line)">
              <textarea
                value={whyText}
                onChange={(e) => setWhyText(e.target.value)}
                rows={3}
                className="w-full rounded border border-neutral-300 px-3 py-2 text-sm"
                placeholder={"Looks like the rose you'd pick — except it stays forever.\nSits softly on a desk, no vase needed."}
              />
            </Field>
            <Field label="Perfect for (one item per line)">
              <textarea
                value={perfectText}
                onChange={(e) => setPerfectText(e.target.value)}
                rows={2}
                className="w-full rounded border border-neutral-300 px-3 py-2 text-sm"
                placeholder={"Birthday\nAnniversary\nJust because"}
              />
            </Field>
          </Section>

          {/* ── Images ── */}
          <Section title="Images & video">
            <label className="mb-1 block text-xs text-neutral-500">
              Tag one video as "hero" to auto-play it on the product page and on shop/category cards. Set hero image for the card thumbnail.
            </label>
            <input
              type="file"
              multiple
              accept="image/*,video/mp4,video/webm,video/quicktime"
              onChange={(e) => handleFiles(e.target.files)}
              className="text-sm"
            />
            {uploading && <div className="mt-1 text-xs text-neutral-400">Uploading…</div>}
            {images.length > 0 && (
              <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                {images.map((url, i) => {
                  const isVideo = isVideoUrl(url);
                  return (
                    <div
                      key={url + i}
                      className={`relative rounded-lg border p-1 ${
                        heroImage === url || heroVideo === url ? "border-neutral-900 ring-1 ring-neutral-900" : "border-neutral-200"
                      }`}
                    >
                      {isVideo ? (
                        <div className="relative">
                          <video
                            src={url}
                            className="h-24 w-full rounded object-cover bg-neutral-900"
                            muted
                            playsInline
                            preload="metadata"
                          />
                          <span className="absolute left-1 top-1 rounded bg-neutral-900/80 px-1 text-[10px] text-white">
                            🎬 Video
                          </span>
                          {heroVideo === url && (
                            <span className="absolute right-1 top-1 rounded bg-hotpink px-1 text-[10px] font-medium text-white">
                              hero
                            </span>
                          )}
                        </div>
                      ) : (
                        <img src={url} alt="" className="h-24 w-full rounded object-cover" />
                      )}
                      <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-[10px]">
                        {!isVideo ? (
                          <button
                            onClick={() => setHeroImage(url)}
                            className={`rounded px-1.5 py-0.5 ${
                              heroImage === url
                                ? "bg-neutral-900 text-white"
                                : "border border-neutral-300 hover:border-neutral-500"
                            }`}
                          >
                            {heroImage === url ? "Hero ✓" : "Set hero"}
                          </button>
                        ) : (
                          <button
                            onClick={() => setHeroVideo((cur) => (cur === url ? null : url))}
                            className={`rounded px-1.5 py-0.5 ${
                              heroVideo === url
                                ? "bg-neutral-900 text-white"
                                : "border border-neutral-300 hover:border-neutral-500"
                            }`}
                          >
                            {heroVideo === url ? "Hero video ✓" : "Set as hero video"}
                          </button>
                        )}
                        <div className="flex gap-1">
                          <button onClick={() => moveImage(i, -1)} className="rounded border px-1.5 py-0.5 hover:bg-neutral-100">↑</button>
                          <button onClick={() => moveImage(i, 1)} className="rounded border px-1.5 py-0.5 hover:bg-neutral-100">↓</button>
                          <button
                            onClick={() => {
                              setImages((a) => a.filter((_, j) => j !== i));
                              if (heroImage === url) setHeroImage(null);
                              if (heroVideo === url) setHeroVideo(null);
                            }}
                            className="rounded border px-1.5 py-0.5 text-red-500 hover:bg-red-50"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Section>
        </div>

        {/* Sticky save bar */}
        <div className="sticky bottom-0 flex items-center justify-between gap-2 border-t bg-white px-5 py-3">
          <div className="text-xs text-neutral-400">
            {initial ? `Last updated: ${new Date(initial.updated_at).toLocaleDateString("en-IN")}` : "New product"}
          </div>
          <div className="flex gap-2">
            <button onClick={onClose} className="rounded border border-neutral-300 px-3 py-1.5 text-sm hover:bg-neutral-50">
              Cancel
            </button>
            <button
              onClick={save}
              disabled={saving || uploading || !name || !priceRupees}
              className="rounded bg-neutral-900 px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
            >
              {saving ? "Saving…" : uploading ? "Uploading…" : initial ? "Save changes" : "Create product"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <div className="text-xs font-semibold uppercase tracking-wide text-neutral-400 border-b border-neutral-100 pb-1">
        {title}
      </div>
      {children}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-neutral-700">{label}</label>
      {children}
    </div>
  );
}
