import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { adminLogin, adminListOrders, adminUpdateOrder } from "@/lib/admin.functions";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Admin — So Fetch" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: AdminPage,
  errorComponent: ({ error }) => (
    <div className="p-6 text-sm text-red-600">Error: {error.message}</div>
  ),
  notFoundComponent: () => <div className="p-6">Not found</div>,
});

const PW_KEY = "sofetch_admin_pw";

type Address = {
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  pincode?: string;
  country?: string;
};
type Product = { slug?: string; name?: string; qty?: number; price?: number };

type Order = {
  id: string;
  razorpay_order_id: string;
  razorpay_payment_id: string | null;
  razorpay_signature: string | null;
  receipt: string;
  customer_name: string;
  phone: string;
  email: string;
  address: Address;
  products: Product[];
  amount: number;
  currency: string;
  payment_status: string;
  fulfillment_status: string;
  notes: string | null;
  gift_note: string | null;
  created_at: string;
  updated_at: string;
};

function formatINR(paise: number) {
  return "₹" + (paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

function AdminPage() {
  const [pw, setPw] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = sessionStorage.getItem(PW_KEY);
    if (saved) setPw(saved);
  }, []);

  if (!pw) return <LoginScreen onAuth={(p) => { sessionStorage.setItem(PW_KEY, p); setPw(p); }} />;
  return <Dashboard password={pw} onLogout={() => { sessionStorage.removeItem(PW_KEY); setPw(null); }} />;
}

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
    <div className="min-h-screen bg-neutral-50 flex items-center justify-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm bg-white border border-neutral-200 rounded-lg p-6 space-y-4">
        <div>
          <h1 className="text-xl font-semibold">So Fetch Admin</h1>
          <p className="text-sm text-neutral-500">Enter admin password</p>
        </div>
        <input
          type="password"
          value={val}
          onChange={(e) => setVal(e.target.value)}
          autoFocus
          className="w-full border border-neutral-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-900"
          placeholder="Password"
        />
        {err && <div className="text-sm text-red-600">{err}</div>}
        <button
          type="submit"
          disabled={loading || !val}
          className="w-full bg-neutral-900 text-white rounded py-2 text-sm font-medium disabled:opacity-50"
        >
          {loading ? "Checking…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}

function Dashboard({ password, onLogout }: { password: string; onLogout: () => void }) {
  const listOrders = useServerFn(adminListOrders);
  const updateOrder = useServerFn(adminUpdateOrder);
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<string>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  async function refresh() {
    try {
      const res = await listOrders({ data: { password } });
      setOrders(res.orders as unknown as Order[]);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Failed to load";
      setError(msg);
      if (msg.includes("Unauthorized")) onLogout();
    }
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stats = useMemo(() => {
    const list = orders ?? [];
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    let todayCount = 0, paid = 0, pending = 0, cancelled = 0, revToday = 0, revMonth = 0;
    for (const o of list) {
      const created = new Date(o.created_at);
      if (created >= today) todayCount++;
      if (o.payment_status === "paid") {
        paid++;
        if (created >= today) revToday += o.amount;
        if (created >= monthStart) revMonth += o.amount;
      } else if (o.payment_status === "created") pending++;
      else if (o.payment_status === "cancelled" || o.payment_status === "failed") cancelled++;
    }
    return { total: list.length, todayCount, paid, pending, cancelled, revToday, revMonth };
  }, [orders]);

  const filtered = useMemo(() => {
    const list = orders ?? [];
    const q = search.trim().toLowerCase();
    return list.filter((o) => {
      if (filter !== "all") {
        const paymentFilters = ["paid", "pending", "cancelled"];
        const fulfillFilters = ["packed", "shipped", "delivered"];
        if (paymentFilters.includes(filter)) {
          if (filter === "pending" && o.payment_status !== "created") return false;
          if (filter === "paid" && o.payment_status !== "paid") return false;
          if (filter === "cancelled" && !["cancelled", "failed"].includes(o.payment_status)) return false;
        } else if (fulfillFilters.includes(filter)) {
          if (o.fulfillment_status !== filter) return false;
        }
      }
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.razorpay_order_id.toLowerCase().includes(q) ||
        o.receipt.toLowerCase().includes(q) ||
        o.customer_name.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q)
      );
    });
  }, [orders, search, filter]);

  function exportCsv() {
    const list = filtered;
    const headers = ["Order ID", "Razorpay Order", "Receipt", "Date", "Customer", "Phone", "Email", "Products", "Amount (INR)", "Payment Status", "Fulfillment", "Razorpay Payment ID", "Address"];
    const rows = list.map((o) => [
      o.id,
      o.razorpay_order_id,
      o.receipt,
      new Date(o.created_at).toISOString(),
      o.customer_name,
      o.phone,
      o.email,
      (o.products || []).map((p) => `${p.name} x${p.qty}`).join("; "),
      (o.amount / 100).toFixed(2),
      o.payment_status,
      o.fulfillment_status,
      o.razorpay_payment_id ?? "",
      [o.address?.line1, o.address?.line2, o.address?.city, o.address?.state, o.address?.pincode, o.address?.country].filter(Boolean).join(", "),
    ]);
    const csv = [headers, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sofetch-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const selected = orders?.find((o) => o.id === selectedId) ?? null;

  async function doUpdate(patch: { fulfillment_status?: "pending" | "packed" | "shipped" | "delivered"; notes?: string }) {
    if (!selected) return;
    try {
      await updateOrder({ data: { password, id: selected.id, ...patch } });
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed");
    }
  }

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900">
      <header className="border-b border-neutral-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="font-semibold">So Fetch Admin</div>
            <a href="/admin/products" className="text-sm text-blue-600 underline">Products</a>
            <a href="/admin/collections" className="text-sm text-blue-600 underline">Collections</a>
            <a href="/admin/reviews" className="text-sm text-blue-600 underline">Reviews</a>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={refresh} className="text-sm px-3 py-1.5 border border-neutral-300 rounded hover:bg-neutral-100">Refresh</button>
            <button onClick={exportCsv} className="text-sm px-3 py-1.5 border border-neutral-300 rounded hover:bg-neutral-100">Export CSV</button>
            <button onClick={onLogout} className="text-sm px-3 py-1.5 border border-neutral-300 rounded hover:bg-neutral-100">Logout</button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        {error && <div className="text-sm text-red-600">{error}</div>}

        {/* Overview */}
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
          <Stat label="Total" value={stats.total} />
          <Stat label="Today" value={stats.todayCount} />
          <Stat label="Paid" value={stats.paid} />
          <Stat label="Pending" value={stats.pending} />
          <Stat label="Cancelled" value={stats.cancelled} />
          <Stat label="Revenue Today" value={formatINR(stats.revToday)} />
          <Stat label="Revenue MTD" value={formatINR(stats.revMonth)} />
        </section>

        {/* Controls */}
        <section className="flex flex-col sm:flex-row gap-2 sm:items-center">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by order id, name, phone…"
            className="flex-1 border border-neutral-300 rounded px-3 py-2 text-sm bg-white"
          />
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="border border-neutral-300 rounded px-3 py-2 text-sm bg-white"
          >
            <option value="all">All</option>
            <optgroup label="Payment">
              <option value="paid">Paid</option>
              <option value="pending">Pending</option>
              <option value="cancelled">Cancelled</option>
            </optgroup>
            <optgroup label="Fulfillment">
              <option value="packed">Packed</option>
              <option value="shipped">Shipped</option>
              <option value="delivered">Delivered</option>
            </optgroup>
          </select>
        </section>

        {/* Table */}
        <section className="bg-white border border-neutral-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-neutral-50 text-left text-neutral-600">
                <tr>
                  <th className="px-3 py-2 font-medium">Order</th>
                  <th className="px-3 py-2 font-medium">Date</th>
                  <th className="px-3 py-2 font-medium">Customer</th>
                  <th className="px-3 py-2 font-medium">Phone</th>
                  <th className="px-3 py-2 font-medium">Product</th>
                  <th className="px-3 py-2 font-medium text-right">Amount</th>
                  <th className="px-3 py-2 font-medium">Payment</th>
                  <th className="px-3 py-2 font-medium">Fulfillment</th>
                </tr>
              </thead>
              <tbody>
                {orders === null && (
                  <tr><td colSpan={8} className="px-3 py-6 text-center text-neutral-500">Loading…</td></tr>
                )}
                {orders && filtered.length === 0 && (
                  <tr><td colSpan={8} className="px-3 py-6 text-center text-neutral-500">No orders</td></tr>
                )}
                {filtered.map((o) => (
                  <tr
                    key={o.id}
                    onClick={() => setSelectedId(o.id)}
                    className="border-t border-neutral-100 hover:bg-neutral-50 cursor-pointer"
                  >
                    <td className="px-3 py-2 font-mono text-xs">{o.receipt}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{new Date(o.created_at).toLocaleString()}</td>
                    <td className="px-3 py-2">
                      {o.customer_name}
                      {o.gift_note && (
                        <span title="Has a handwritten note to write" className="ml-1.5 text-hotpink">✦</span>
                      )}
                    </td>
                    <td className="px-3 py-2">{o.phone}</td>
                    <td className="px-3 py-2">{(o.products || []).map((p) => `${p.name} x${p.qty}`).join(", ")}</td>
                    <td className="px-3 py-2 text-right">{formatINR(o.amount)}</td>
                    <td className="px-3 py-2"><StatusPill value={o.payment_status} /></td>
                    <td className="px-3 py-2"><StatusPill value={o.fulfillment_status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {selected && (
        <OrderDetail
          order={selected}
          onClose={() => setSelectedId(null)}
          onUpdate={doUpdate}
        />
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="bg-white border border-neutral-200 rounded-lg p-3">
      <div className="text-xs text-neutral-500">{label}</div>
      <div className="text-lg font-semibold mt-0.5">{value}</div>
    </div>
  );
}

function StatusPill({ value }: { value: string }) {
  const colors: Record<string, string> = {
    paid: "bg-green-100 text-green-800",
    created: "bg-amber-100 text-amber-800",
    cancelled: "bg-neutral-200 text-neutral-700",
    failed: "bg-red-100 text-red-800",
    signature_invalid: "bg-red-100 text-red-800",
    pending: "bg-neutral-200 text-neutral-700",
    packed: "bg-blue-100 text-blue-800",
    shipped: "bg-indigo-100 text-indigo-800",
    delivered: "bg-green-100 text-green-800",
  };
  const cls = colors[value] ?? "bg-neutral-200 text-neutral-700";
  return <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${cls}`}>{value}</span>;
}

function OrderDetail({
  order,
  onClose,
  onUpdate,
}: {
  order: Order;
  onClose: () => void;
  onUpdate: (patch: { fulfillment_status?: "pending" | "packed" | "shipped" | "delivered"; notes?: string }) => Promise<void>;
}) {
  const [notes, setNotes] = useState(order.notes ?? "");
  const [saving, setSaving] = useState(false);

  useEffect(() => { setNotes(order.notes ?? ""); }, [order.id, order.notes]);

  async function saveNotes() {
    setSaving(true);
    await onUpdate({ notes });
    setSaving(false);
  }

  const addr = order.address || {};
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex justify-end" onClick={onClose}>
      <div className="bg-white w-full max-w-xl h-full overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 bg-white border-b border-neutral-200 px-4 py-3 flex items-center justify-between">
          <div>
            <div className="text-xs text-neutral-500 font-mono">{order.receipt}</div>
            <div className="text-sm font-semibold">{order.customer_name}</div>
          </div>
          <button onClick={onClose} className="text-sm px-3 py-1.5 border border-neutral-300 rounded">Close</button>
        </div>

        <div className="p-4 space-y-5 text-sm">
          <Section title="Customer">
            <Row label="Name" value={order.customer_name} />
            <Row label="Phone" value={order.phone} />
            <Row label="Email" value={order.email} />
          </Section>

          <Section title="Shipping">
            <div className="text-neutral-700">
              {[addr.line1, addr.line2, addr.city, addr.state, addr.pincode, addr.country].filter(Boolean).join(", ")}
            </div>
          </Section>

          <Section title="Payment">
            <Row label="Razorpay Order" value={order.razorpay_order_id} mono />
            <Row label="Razorpay Payment" value={order.razorpay_payment_id ?? "—"} mono />
            <Row label="Amount" value={formatINR(order.amount)} />
            <Row label="Status" value={<StatusPill value={order.payment_status} />} />
            <Row label="Placed" value={new Date(order.created_at).toLocaleString()} />
          </Section>

          {order.gift_note && (
            <Section title="✦ Handwritten note — write this on the card">
              <div className="rounded border border-hotpink/30 bg-blush/40 px-3 py-2.5 text-neutral-800 whitespace-pre-wrap">
                {order.gift_note}
              </div>
            </Section>
          )}

          <Section title="Products">
            <ul className="divide-y divide-neutral-100 border border-neutral-200 rounded">
              {(order.products || []).map((p, i) => (
                <li key={i} className="px-3 py-2 flex justify-between">
                  <span>{p.name} <span className="text-neutral-500">x{p.qty}</span></span>
                  <span>{formatINR((p.price ?? 0) * (p.qty ?? 0))}</span>
                </li>
              ))}
            </ul>
          </Section>

          <Section title={`Fulfillment — ${order.fulfillment_status}`}>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => onUpdate({ fulfillment_status: "packed" })} className="px-3 py-1.5 text-sm border border-neutral-300 rounded hover:bg-neutral-100">Mark Packed</button>
              <button onClick={() => onUpdate({ fulfillment_status: "shipped" })} className="px-3 py-1.5 text-sm border border-neutral-300 rounded hover:bg-neutral-100">Mark Shipped</button>
              <button onClick={() => onUpdate({ fulfillment_status: "delivered" })} className="px-3 py-1.5 text-sm border border-neutral-300 rounded hover:bg-neutral-100">Mark Delivered</button>
            </div>
          </Section>

          <Section title="Internal Notes">
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={4}
              placeholder="e.g. Customer requested delivery after 15th."
              className="w-full border border-neutral-300 rounded px-3 py-2 text-sm"
            />
            <div className="mt-2">
              <button onClick={saveNotes} disabled={saving} className="px-3 py-1.5 text-sm bg-neutral-900 text-white rounded disabled:opacity-50">
                {saving ? "Saving…" : "Save notes"}
              </button>
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-neutral-500 mb-2">{title}</div>
      <div className="space-y-1">{children}</div>
    </div>
  );
}

function Row({ label, value, mono }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-neutral-500">{label}</span>
      <span className={mono ? "font-mono text-xs text-right break-all" : "text-right"}>{value}</span>
    </div>
  );
}
