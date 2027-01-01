import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { trackOrder } from "@/lib/track-order.functions";

export const Route = createFileRoute("/track-order")({
  head: () => ({
    meta: [
      { title: "Track Order — So Fetch" },
      { name: "description", content: "Track your So Fetch order using your order number and email." },
    ],
  }),
  component: Track,
});

type OrderResult = {
  id: string;
  products: Array<{ slug?: string; name?: string; qty?: number; price?: number }>;
  amount: number;
  currency: string;
  fulfillmentStatus: string;
  city: string | null;
  createdAt: string;
  estimatedDelivery: { from: string; to: string } | null;
};

const STATUS_COPY: Record<string, { label: string; hint: string }> = {
  pending: { label: "Order received", hint: "We’ve got your order and it’s waiting to be made." },
  packed: { label: "Packed", hint: "Your gift is packed and ready to ship." },
  shipped: { label: "Shipped", hint: "Your gift is on its way." },
  delivered: { label: "Delivered", hint: "Your gift has arrived. We hope it’s loved." },
};

function formatINR(paise: number, currency: string) {
  const amount = paise / 100;
  if (currency !== "INR") return `${currency} ${amount.toLocaleString()}`;
  return "₹" + amount.toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

function Track() {
  const track = useServerFn(trackOrder);
  const [orderId, setOrderId] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<OrderResult | null>(null);
  const [searched, setSearched] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    setSearched(false);

    const trimmedId = orderId.trim();
    const trimmedEmail = email.trim();
    if (!trimmedId || !trimmedEmail) {
      setError("Enter both your order ID and email.");
      return;
    }

    setLoading(true);
    try {
      const res = await track({ data: { orderId: trimmedId, email: trimmedEmail } });
      setSearched(true);
      if (res.found) {
        setResult(res.order);
      } else {
        setResult(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="container-page py-12 md:py-20">
      <div className="mx-auto max-w-md">
        <h1 className="font-display text-4xl">Track your order</h1>
        <p className="mt-2 text-sm text-charcoal/80">
          Enter your order ID and the email used at checkout. You'll find your order ID on the confirmation
          page or in your confirmation email.
        </p>

        <form onSubmit={submit} className="mt-6 space-y-3 rounded-2xl border border-border bg-cream p-5">
          <div>
            <label htmlFor="track-order-id" className="sr-only">
              Order ID
            </label>
            <input
              id="track-order-id"
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
              className="w-full rounded-lg border border-border bg-cream px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-charcoal/30"
              placeholder="Order ID (from your confirmation page)"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
            />
          </div>
          <div>
            <label htmlFor="track-order-email" className="sr-only">
              Email
            </label>
            <input
              id="track-order-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-border bg-cream px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-charcoal/30"
              placeholder="Email used at checkout"
              autoComplete="email"
            />
          </div>
          {error && <div className="text-sm text-red-600">{error}</div>}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-charcoal py-3.5 text-sm font-medium text-cream disabled:opacity-60"
          >
            {loading ? "Looking it up…" : "Track"}
          </button>
        </form>

        {searched && !result && !error && (
          <div className="mt-4 rounded-2xl border border-border bg-oat p-5 text-sm text-charcoal/80">
            We couldn't find a paid order matching that ID and email. Double check both, or email{" "}
            <a className="underline" href="mailto:hello@sofetch.in">
              hello@sofetch.in
            </a>{" "}
            and we'll sort it out.
          </div>
        )}

        {result && (
          <div className="mt-4 rounded-2xl border border-border bg-oat p-5 text-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="font-medium text-charcoal">
                {STATUS_COPY[result.fulfillmentStatus]?.label ?? result.fulfillmentStatus}
              </span>
              <span className="text-xs text-charcoal/70">
                {new Date(result.createdAt).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </span>
            </div>
            <p className="mt-1 text-charcoal/70">
              {STATUS_COPY[result.fulfillmentStatus]?.hint ?? "We'll update this as your order moves along."}
            </p>

            {result.estimatedDelivery && result.fulfillmentStatus !== "delivered" && (
              <p className="mt-2 rounded-lg bg-blush/40 px-3 py-2 text-xs font-medium text-charcoal">
                Estimated delivery:{" "}
                {new Date(result.estimatedDelivery.from).toLocaleDateString("en-IN", {
                  weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata",
                })}
                {" – "}
                {new Date(result.estimatedDelivery.to).toLocaleDateString("en-IN", {
                  weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata",
                })}
              </p>
            )}

            <ul className="mt-4 space-y-1 border-t border-border pt-3">
              {result.products.map((p, i) => (
                <li key={i} className="flex justify-between gap-3 text-charcoal/80">
                  <span>
                    {p.name ?? p.slug} {p.qty && p.qty > 1 ? `× ${p.qty}` : ""}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-3 flex justify-between border-t border-border pt-3 font-medium text-charcoal">
              <span>Total</span>
              <span>{formatINR(result.amount, result.currency)}</span>
            </div>
            {result.city && <p className="mt-2 text-xs text-charcoal/70">Shipping to {result.city}</p>}
          </div>
        )}

        <p className="mt-4 text-xs text-charcoal/70 text-center">
          Stuck? <a className="underline" href="mailto:hello@sofetch.in">hello@sofetch.in</a>
        </p>
      </div>
    </section>
  );
}
