import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState, useCallback } from "react";
import {
  adminListCollections,
  adminUpsertCollection,
  adminDeleteCollection,
  adminGetCollectionProducts,
  adminSetCollectionProducts,
  adminReorderCollectionProducts,
} from "@/lib/admin-collections.functions";
import { adminListProducts } from "@/lib/admin-products.functions";
import { adminLogin } from "@/lib/admin.functions";
import type { CollectionRow, DbProduct } from "@/lib/app-types";

export const Route = createFileRoute("/admin_/collections")({
  head: () => ({
    meta: [
      { title: "Collections — Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: CollectionsAdminPage,
  errorComponent: ({ error }) => (
    <div className="p-6 text-sm text-red-600">Error: {error.message}</div>
  ),
});

const PW_KEY = "sofetch_admin_pw";

// ── Root page ─────────────────────────────────────────────────────────────────
function CollectionsAdminPage() {
  const [pw, setPw] = useState<string | null>(null);
  useEffect(() => {
    const saved = sessionStorage.getItem(PW_KEY);
    if (saved) setPw(saved);
  }, []);
  if (!pw)
    return (
      <LoginScreen
        onAuth={(p) => {
          sessionStorage.setItem(PW_KEY, p);
          setPw(p);
        }}
      />
    );
  return (
    <CollectionsDashboard
      password={pw}
      onLogout={() => {
        sessionStorage.removeItem(PW_KEY);
        setPw(null);
      }}
    />
  );
}

// ── Login ─────────────────────────────────────────────────────────────────────
function LoginScreen({ onAuth }: { onAuth: (pw: string) => void }) {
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
    <div className="flex min-h-[60vh] items-center justify-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4">
        <h1 className="text-xl font-semibold">Admin — Collections</h1>
        <input
          type="password"
          value={val}
          onChange={(e) => setVal(e.target.value)}
          autoFocus
          placeholder="Password"
          className="w-full rounded border px-3 py-2 text-sm"
        />
        {err && <p className="text-sm text-red-600">{err}</p>}
        <button
          disabled={loading || !val}
          className="w-full rounded bg-charcoal py-2 text-sm font-medium text-cream disabled:opacity-50"
        >
          {loading ? "Checking…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}

// ── Status badge ─────────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    active: "bg-green-100 text-green-700",
    draft: "bg-gray-100 text-gray-700",
    archived: "bg-yellow-100 text-yellow-800",
  };
  return (
    <span className={`rounded px-2 py-0.5 text-xs ${map[status] ?? "bg-gray-100"}`}>
      {status}
    </span>
  );
}

// ── Type badge ────────────────────────────────────────────────────────────────
function TypeBadge({ type }: { type: string }) {
  return (
    <span
      className={`rounded px-2 py-0.5 text-xs font-medium ${
        type === "smart" ? "bg-purple-100 text-purple-700" : "bg-blue-100 text-blue-700"
      }`}
    >
      {type}
    </span>
  );
}

// ── Main dashboard ────────────────────────────────────────────────────────────
function CollectionsDashboard({
  password,
  onLogout,
}: {
  password: string;
  onLogout: () => void;
}) {
  const listFn = useServerFn(adminListCollections);
  const deleteFn = useServerFn(adminDeleteCollection);

  const [collections, setCollections] = useState<CollectionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "manual" | "smart">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "draft" | "archived">("all");
  const [editing, setEditing] = useState<CollectionRow | "new" | null>(null);
  const [managingProducts, setManagingProducts] = useState<CollectionRow | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listFn({ data: { password } });
      setCollections(res.collections);
    } catch (e) {
      if ((e as Error).message === "Unauthorized") onLogout();
    } finally {
      setLoading(false);
    }
  }, [listFn, password, onLogout]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return collections.filter((c) => {
      if (typeFilter !== "all" && c.type !== typeFilter) return false;
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (!term) return true;
      return c.name.toLowerCase().includes(term) || c.slug.toLowerCase().includes(term);
    });
  }, [collections, q, typeFilter, statusFilter]);

  // If managing products for a collection, show that panel
  if (managingProducts) {
    return (
      <ProductManager
        password={password}
        collection={managingProducts}
        onBack={() => {
          setManagingProducts(null);
          refresh();
        }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-7xl p-4 sm:p-6">
      {/* ── Header ── */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-semibold">Collections</h1>
          <Link to="/admin" className="text-sm text-blue-600 underline">Orders</Link>
          <Link to="/admin/products" className="text-sm text-blue-600 underline">Products</Link>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setEditing("new")}
            className="rounded bg-charcoal px-3 py-1.5 text-sm font-medium text-cream"
          >
            + New collection
          </button>
          <button onClick={onLogout} className="text-xs text-gray-500 underline">
            Sign out
          </button>
        </div>
      </div>

      {/* ── Filters ── */}
      <div className="mb-3 flex flex-wrap gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name or slug…"
          className="min-w-[180px] flex-1 rounded border px-3 py-1.5 text-sm"
        />
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
          className="rounded border px-2 py-1.5 text-sm"
        >
          <option value="all">All types</option>
          <option value="manual">Manual</option>
          <option value="smart">Smart</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          className="rounded border px-2 py-1.5 text-sm"
        >
          <option value="all">All status</option>
          <option value="active">Active</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {/* ── Info bar ── */}
      <div className="mb-3 rounded border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-700">
        <strong>Smart collections</strong> resolve products automatically from rules (category,
        tags, price, featured). <strong>Manual collections</strong> let you hand-pick and reorder
        products. Public URLs: <code>/collections/[slug]</code>
      </div>

      {/* ── Table ── */}
      <div className="overflow-x-auto rounded border">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
            <tr>
              <th className="px-3 py-2">Order</th>
              <th className="px-3 py-2">Name</th>
              <th className="px-3 py-2">Slug</th>
              <th className="px-3 py-2">Type</th>
              <th className="px-3 py-2">Featured</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Banner</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={8} className="px-3 py-8 text-center text-gray-400">
                  Loading…
                </td>
              </tr>
            )}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="px-3 py-8 text-center text-gray-400">
                  No collections. Create one above.
                </td>
              </tr>
            )}
            {filtered.map((c) => (
              <tr key={c.id} className="border-t hover:bg-gray-50">
                <td className="px-3 py-2 text-center text-gray-400">{c.display_order}</td>
                <td className="px-3 py-2 font-medium">{c.name}</td>
                <td className="px-3 py-2 font-mono text-xs text-gray-500">/{c.slug}</td>
                <td className="px-3 py-2">
                  <TypeBadge type={c.type} />
                </td>
                <td className="px-3 py-2 text-center">
                  {c.featured ? (
                    <span className="text-amber-500">★</span>
                  ) : (
                    <span className="text-gray-200">★</span>
                  )}
                </td>
                <td className="px-3 py-2">
                  <StatusBadge status={c.status} />
                </td>
                <td className="px-3 py-2">
                  {c.banner_image ? (
                    <img
                      src={c.banner_image}
                      alt=""
                      className="h-8 w-14 rounded object-cover"
                    />
                  ) : (
                    <span className="text-xs text-gray-300">none</span>
                  )}
                </td>
                <td className="px-3 py-2">
                  <div className="flex items-center gap-1">
                    {c.type === "manual" && (
                      <button
                        onClick={() => setManagingProducts(c)}
                        className="rounded border px-2 py-1 text-xs text-blue-600 hover:bg-blue-50"
                      >
                        Products
                      </button>
                    )}
                    <a
                      href={`/collections/${c.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded border px-2 py-1 text-xs hover:bg-gray-100"
                    >
                      Preview
                    </a>
                    <button
                      onClick={() => setEditing(c)}
                      className="rounded border px-2 py-1 text-xs hover:bg-gray-100"
                    >
                      Edit
                    </button>
                    <button
                      onClick={async () => {
                        if (!confirm(`Delete "${c.name}"? This cannot be undone.`)) return;
                        await deleteFn({ data: { password, id: c.id } });
                        refresh();
                      }}
                      className="rounded border px-2 py-1 text-xs text-red-600 hover:bg-red-50"
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── Edit / Create drawer ── */}
      {editing && (
        <CollectionDrawer
          password={password}
          initial={editing === "new" ? null : editing}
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

// ── Collection edit drawer ────────────────────────────────────────────────────
function slugify(s: string) {
  return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function CollectionDrawer({
  password,
  initial,
  onClose,
  onSaved,
}: {
  password: string;
  initial: CollectionRow | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const upsert = useServerFn(adminUpsertCollection);

  const [name, setName] = useState(initial?.name ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [bannerImage, setBannerImage] = useState(initial?.banner_image ?? "");
  const [type, setType] = useState<"manual" | "smart">(initial?.type ?? "manual");
  const [featured, setFeatured] = useState(initial?.featured ?? false);
  const [displayOrder, setDisplayOrder] = useState(String(initial?.display_order ?? 0));
  const [status, setStatus] = useState<"active" | "draft" | "archived">(
    initial?.status ?? "active",
  );
  // Smart rules
  const [ruleCategory, setRuleCategory] = useState(initial?.rule_category ?? "");
  const [ruleTags, setRuleTags] = useState(
    (initial?.rule_tags ?? []).join(", "),
  );
  const [rulePriceMin, setRulePriceMin] = useState(
    initial?.rule_price_min != null ? String(initial.rule_price_min / 100) : "",
  );
  const [rulePriceMax, setRulePriceMax] = useState(
    initial?.rule_price_max != null ? String(initial.rule_price_max / 100) : "",
  );
  const [ruleFeatured, setRuleFeatured] = useState<"" | "true" | "false">(
    initial?.rule_featured === true ? "true" : initial?.rule_featured === false ? "false" : "",
  );

  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setErr(null);
    try {
      const finalSlug = slug.trim() || slugify(name);
      await upsert({
        data: {
          password,
          collection: {
            id: initial?.id,
            name: name.trim(),
            slug: finalSlug,
            description: description.trim() || null,
            banner_image: bannerImage.trim() || null,
            type,
            featured,
            display_order: parseInt(displayOrder || "0", 10) || 0,
            status,
            rule_category: type === "smart" ? (ruleCategory.trim() || null) : null,
            rule_tags:
              type === "smart"
                ? ruleTags.split(",").map((s) => s.trim()).filter(Boolean)
                : [],
            rule_price_min:
              type === "smart" && rulePriceMin
                ? Math.round(parseFloat(rulePriceMin) * 100)
                : null,
            rule_price_max:
              type === "smart" && rulePriceMax
                ? Math.round(parseFloat(rulePriceMax) * 100)
                : null,
            rule_featured:
              type === "smart" && ruleFeatured !== ""
                ? ruleFeatured === "true"
                : null,
          },
        },
      });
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
      <div className="ml-auto flex h-full w-full max-w-xl flex-col overflow-y-auto bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-white px-4 py-3">
          <h2 className="text-lg font-semibold">
            {initial ? "Edit collection" : "New collection"}
          </h2>
          <button onClick={onClose} className="text-sm text-gray-500">
            Close
          </button>
        </div>

        <div className="space-y-4 p-4">
          {err && (
            <div className="rounded border border-red-300 bg-red-50 p-2 text-sm text-red-700">
              {err}
            </div>
          )}

          <Field label="Collection name">
            <input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!initial && !slug) setSlug(slugify(e.target.value));
              }}
              className="w-full rounded border px-3 py-2 text-sm"
            />
          </Field>

          <Field label="Slug (used in URL: /collections/[slug])">
            <input
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="w-full rounded border px-3 py-2 text-sm font-mono"
            />
          </Field>

          <Field label="Description">
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="w-full rounded border px-3 py-2 text-sm"
            />
          </Field>

          <Field label="Banner image URL (optional)">
            <input
              value={bannerImage}
              onChange={(e) => setBannerImage(e.target.value)}
              placeholder="https://…"
              className="w-full rounded border px-3 py-2 text-sm"
            />
            {bannerImage && (
              <img
                src={bannerImage}
                alt=""
                className="mt-2 h-24 w-full rounded object-cover"
              />
            )}
          </Field>

          <div className="grid grid-cols-3 gap-3">
            <Field label="Type">
              <select
                value={type}
                onChange={(e) => setType(e.target.value as "manual" | "smart")}
                className="w-full rounded border px-3 py-2 text-sm"
              >
                <option value="manual">Manual</option>
                <option value="smart">Smart</option>
              </select>
            </Field>
            <Field label="Status">
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as typeof status)}
                className="w-full rounded border px-3 py-2 text-sm"
              >
                <option value="active">Active</option>
                <option value="draft">Draft</option>
                <option value="archived">Archived</option>
              </select>
            </Field>
            <Field label="Display order">
              <input
                type="number"
                value={displayOrder}
                onChange={(e) => setDisplayOrder(e.target.value)}
                className="w-full rounded border px-3 py-2 text-sm"
              />
            </Field>
          </div>

          <Field label="Featured">
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
              />
              Show in featured sections
            </label>
          </Field>

          {/* ── Smart rules ── */}
          {type === "smart" && (
            <div className="rounded border border-purple-200 bg-purple-50 p-3 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-purple-700">
                Smart Rules — products matching ALL active rules are included
              </div>

              <Field label="Category">
                <input
                  value={ruleCategory}
                  onChange={(e) => setRuleCategory(e.target.value)}
                  placeholder="bouquets, plushies, keychains…"
                  className="w-full rounded border px-3 py-2 text-sm"
                />
              </Field>

              <Field label="Tags (comma-separated — product must have ANY of these)">
                <input
                  value={ruleTags}
                  onChange={(e) => setRuleTags(e.target.value)}
                  placeholder="birthday, anniversary, just-because"
                  className="w-full rounded border px-3 py-2 text-sm"
                />
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field label="Min price (₹)">
                  <input
                    type="number"
                    value={rulePriceMin}
                    onChange={(e) => setRulePriceMin(e.target.value)}
                    placeholder="0"
                    className="w-full rounded border px-3 py-2 text-sm"
                  />
                </Field>
                <Field label="Max price (₹)">
                  <input
                    type="number"
                    value={rulePriceMax}
                    onChange={(e) => setRulePriceMax(e.target.value)}
                    placeholder="9999"
                    className="w-full rounded border px-3 py-2 text-sm"
                  />
                </Field>
              </div>

              <Field label="Featured products only">
                <select
                  value={ruleFeatured}
                  onChange={(e) => setRuleFeatured(e.target.value as "" | "true" | "false")}
                  className="w-full rounded border px-3 py-2 text-sm"
                >
                  <option value="">Any</option>
                  <option value="true">Featured only</option>
                  <option value="false">Non-featured only</option>
                </select>
              </Field>
            </div>
          )}

          {type === "manual" && (
            <div className="rounded border border-blue-100 bg-blue-50 p-3 text-xs text-blue-700">
              After saving, click <strong>Products</strong> on this collection to hand-pick
              and reorder which products appear.
            </div>
          )}
        </div>

        <div className="sticky bottom-0 flex items-center justify-end gap-2 border-t bg-white px-4 py-3">
          <button onClick={onClose} className="rounded border px-3 py-1.5 text-sm">
            Cancel
          </button>
          <button
            onClick={save}
            disabled={saving || !name.trim()}
            className="rounded bg-charcoal px-3 py-1.5 text-sm font-medium text-cream disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save collection"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Product manager for manual collections ────────────────────────────────────
function ProductManager({
  password,
  collection,
  onBack,
}: {
  password: string;
  collection: CollectionRow;
  onBack: () => void;
}) {
  const getProductsFn = useServerFn(adminGetCollectionProducts);
  const setProductsFn = useServerFn(adminSetCollectionProducts);
  const reorderFn = useServerFn(adminReorderCollectionProducts);
  const listAllFn = useServerFn(adminListProducts);

  const [memberProducts, setMemberProducts] = useState<DbProduct[]>([]);
  const [allProducts, setAllProducts] = useState<DbProduct[]>([]);
  const [memberIds, setMemberIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [dirty, setDirty] = useState(false);
  const [dragging, setDragging] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      const [colRes, allRes] = await Promise.all([
        getProductsFn({ data: { password, collection_id: collection.id } }),
        listAllFn({ data: { password } }),
      ]);
      setMemberProducts(colRes.products as unknown as DbProduct[]);
      setMemberIds(new Set(colRes.memberIds));
      setAllProducts(allRes.products as unknown as DbProduct[]);
      setLoading(false);
    }
    void load();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const nonMembers = useMemo(() => {
    const term = search.trim().toLowerCase();
    return allProducts.filter(
      (p) =>
        !memberIds.has(p.id) &&
        (p.status === "active" || p.status === "draft") &&
        (!term || p.name.toLowerCase().includes(term) || p.slug.toLowerCase().includes(term)),
    );
  }, [allProducts, memberIds, search]);

  function addProduct(p: DbProduct) {
    setMemberProducts((prev) => [...prev, p]);
    setMemberIds((prev) => new Set([...prev, p.id]));
    setDirty(true);
  }

  function removeProduct(id: string) {
    setMemberProducts((prev) => prev.filter((p) => p.id !== id));
    setMemberIds((prev) => {
      const n = new Set(prev);
      n.delete(id);
      return n;
    });
    setDirty(true);
  }

  function moveProduct(idx: number, dir: -1 | 1) {
    setMemberProducts((prev) => {
      const next = [...prev];
      const j = idx + dir;
      if (j < 0 || j >= next.length) return prev;
      [next[idx], next[j]] = [next[j], next[idx]];
      return next;
    });
    setDirty(true);
  }

  async function save() {
    setSaving(true);
    try {
      await setProductsFn({
        data: {
          password,
          collection_id: collection.id,
          product_ids: memberProducts.map((p) => p.id),
        },
      });
      setDirty(false);
    } finally {
      setSaving(false);
    }
  }

  // Drag-to-reorder
  function onDragStart(id: string) {
    setDragging(id);
  }
  function onDragOver(e: React.DragEvent, targetId: string) {
    e.preventDefault();
    if (!dragging || dragging === targetId) return;
    const fromIdx = memberProducts.findIndex((p) => p.id === dragging);
    const toIdx = memberProducts.findIndex((p) => p.id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;
    setMemberProducts((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
    setDirty(true);
  }
  function onDragEnd() {
    setDragging(null);
  }

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-sm text-gray-400">
        Loading…
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl p-4 sm:p-6">
      {/* ── Header ── */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <button onClick={onBack} className="mb-1 text-xs text-blue-600 underline">
            ← Back to collections
          </button>
          <h1 className="text-xl font-semibold">
            Products in &ldquo;{collection.name}&rdquo;
          </h1>
          <p className="text-xs text-gray-500">
            Manual collection · {memberProducts.length} product
            {memberProducts.length !== 1 ? "s" : ""}
            {dirty && (
              <span className="ml-2 font-medium text-amber-600">Unsaved changes</span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href={`/collections/${collection.slug}`}
            target="_blank"
            rel="noreferrer"
            className="rounded border px-3 py-1.5 text-sm hover:bg-gray-50"
          >
            Preview ↗
          </a>
          <button
            onClick={save}
            disabled={saving || !dirty}
            className="rounded bg-charcoal px-3 py-1.5 text-sm font-medium text-cream disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save order & products"}
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* ── Left: current collection ── */}
        <div>
          <div className="mb-2 text-sm font-semibold text-gray-700">
            In this collection
            <span className="ml-2 text-xs font-normal text-gray-400">
              Drag to reorder, or use ↑↓ arrows
            </span>
          </div>
          {memberProducts.length === 0 ? (
            <div className="rounded border border-dashed border-gray-300 py-12 text-center text-sm text-gray-400">
              No products yet. Add some from the right →
            </div>
          ) : (
            <ul className="divide-y rounded border">
              {memberProducts.map((p, i) => (
                <li
                  key={p.id}
                  draggable
                  onDragStart={() => onDragStart(p.id)}
                  onDragOver={(e) => onDragOver(e, p.id)}
                  onDragEnd={onDragEnd}
                  className={`flex items-center gap-3 bg-white px-3 py-2 ${
                    dragging === p.id ? "opacity-40" : ""
                  }`}
                >
                  <span className="cursor-grab text-gray-300 select-none">⠿</span>
                  <div className="h-10 w-10 flex-shrink-0 overflow-hidden rounded bg-gray-100">
                    {p.hero_image && (
                      <img
                        src={p.hero_image}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{p.name}</div>
                    <div className="text-xs text-gray-400">
                      ₹{(p.price / 100).toLocaleString("en-IN")}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => moveProduct(i, -1)}
                      disabled={i === 0}
                      className="rounded border px-1.5 py-0.5 text-xs disabled:opacity-30"
                    >
                      ↑
                    </button>
                    <button
                      onClick={() => moveProduct(i, 1)}
                      disabled={i === memberProducts.length - 1}
                      className="rounded border px-1.5 py-0.5 text-xs disabled:opacity-30"
                    >
                      ↓
                    </button>
                    <button
                      onClick={() => removeProduct(p.id)}
                      className="rounded border px-1.5 py-0.5 text-xs text-red-500"
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* ── Right: product picker ── */}
        <div>
          <div className="mb-2 text-sm font-semibold text-gray-700">
            All products
            <span className="ml-2 text-xs font-normal text-gray-400">
              Click to add to collection
            </span>
          </div>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products…"
            className="mb-2 w-full rounded border px-3 py-2 text-sm"
          />
          <ul className="max-h-[60vh] divide-y overflow-y-auto rounded border">
            {nonMembers.length === 0 && (
              <li className="py-8 text-center text-sm text-gray-400">
                {search ? "No results" : "All products are already in this collection"}
              </li>
            )}
            {nonMembers.map((p) => (
              <li
                key={p.id}
                className="flex cursor-pointer items-center gap-3 bg-white px-3 py-2 hover:bg-green-50"
                onClick={() => addProduct(p)}
              >
                <div className="h-10 w-10 flex-shrink-0 overflow-hidden rounded bg-gray-100">
                  {p.hero_image && (
                    <img
                      src={p.hero_image}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{p.name}</div>
                  <div className="text-xs text-gray-400">
                    /{p.slug} · ₹{(p.price / 100).toLocaleString("en-IN")} ·{" "}
                    <span
                      className={
                        p.status === "active" ? "text-green-600" : "text-gray-400"
                      }
                    >
                      {p.status}
                    </span>
                  </div>
                </div>
                <span className="text-xs text-green-600">+ Add</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium">{label}</label>
      {children}
    </div>
  );
}
