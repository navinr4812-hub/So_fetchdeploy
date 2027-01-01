import { createFileRoute, Link } from "@tanstack/react-router";
import { Minus, Plus, ShieldCheck, Truck, X } from "lucide-react";
import { FREE_SHIP_THRESHOLD, useCart } from "@/lib/cart";
import { formatINR } from "@/lib/products";
import { shippingFor } from "@/lib/order-totals";
import { PriceSync } from "@/components/PriceSync";
import { ADDONS_BY_ID } from "@/lib/addons";
import { useProducts } from "@/lib/products-store";

export const Route = createFileRoute("/cart")({
  head: () => ({
    meta: [
      { title: "Your Gift Bag — So Fetch" },
      { name: "description", content: "Review your gifts and check out." },
    ],
  }),
  component: CartPage,
});

function CartPage() {
  const { lines, setQty, remove, subtotal, add, addons, toggleAddon } = useCart();
  const { products, bySlug } = useProducts();
  const remaining = Math.max(0, FREE_SHIP_THRESHOLD - subtotal);
  const shipping = shippingFor(subtotal);
  const total = subtotal + shipping;
  const upsells = products
    .filter((p) => !lines.some((l) => l.slug === p.slug))
    .sort((a, b) => a.price - b.price)
    .slice(0, 3);

  return (
    <section className="container-page py-8 md:py-12">
      <PriceSync />
      <h1 className="font-display text-3xl md:text-4xl">Your Gift Bag</h1>
      <p className="mt-1 text-sm text-charcoal/70">
        Check your gifts. You can add a free gift note at checkout.
      </p>

      {lines.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-border bg-cream p-10 text-center">
          <p className="text-charcoal/80">Your bag is empty.</p>
          <Link
            to="/shop"
            className="btn mt-4"
          >
            Browse gifts
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
          {/* Lines */}
          <div className="space-y-4">
            {/* Free shipping bar */}
            <div className="rounded-2xl bg-oat p-4">
              <div className="text-xs text-charcoal/80">
                {remaining > 0 ? (
                  <>
                    Add <span className="font-medium text-charcoal">{formatINR(remaining)}</span>{" "}
                    more for free shipping
                  </>
                ) : (
                  <span className="font-medium text-success">Free shipping unlocked</span>
                )}
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-cream">
                <div
                  className="h-full rounded-full bg-charcoal transition-[width] duration-500"
                  style={{ width: `${Math.min(100, (subtotal / FREE_SHIP_THRESHOLD) * 100)}%` }}
                />
              </div>
            </div>

            <ul className="divide-y divide-border rounded-2xl border border-border bg-cream">
              {lines.map((l) => {
                // Tagline is a nice-to-have that comes from the full catalog
                // once it loads; everything else renders instantly from the
                // denormalized cart line, so the cart page never has to wait
                // on a full product fetch to show what's in the bag.
                const tagline = bySlug.get(l.slug)?.tagline;
                return (
                  <li key={l.slug} className="grid grid-cols-[96px_1fr] gap-4 p-4 md:grid-cols-[120px_1fr_auto]">
                    <img
                      src={l.image}
                      alt={l.name}
                      width={240}
                      height={240}
                      loading="lazy"
                      className="h-24 w-24 md:h-28 md:w-28 rounded-lg object-cover bg-oat"
                    />
                    <div className="min-w-0">
                      <div className="flex items-start justify-between gap-3">
                        <Link
                          to="/product/$slug"
                          params={{ slug: l.slug }}
                          className="font-medium text-charcoal"
                        >
                          {l.name}
                        </Link>
                        <button
                          aria-label="Remove"
                          onClick={() => remove(l.slug)}
                          className="text-muted-foreground hover:text-charcoal md:hidden"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      {tagline && <div className="text-xs text-muted-foreground">{tagline}</div>}
                      <div className="mt-3 flex items-center gap-4">
                        <div className="inline-flex items-center rounded-full border border-border">
                          <button onClick={() => setQty(l.slug, l.qty - 1)} className="p-2" aria-label="Decrease">
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-6 text-center text-sm">{l.qty}</span>
                          <button onClick={() => setQty(l.slug, l.qty + 1)} className="p-2" aria-label="Increase">
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="text-sm font-medium">{formatINR(l.price * l.qty)}</div>
                      </div>
                    </div>
                    <button
                      aria-label="Remove"
                      onClick={() => remove(l.slug)}
                      className="hidden md:block text-muted-foreground hover:text-charcoal"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </li>
                );
              })}
            </ul>

            {addons.map((id) => (
              <div key={id} className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-cream p-4 text-sm">
                <span>{ADDONS_BY_ID[id]?.name} · {formatINR(ADDONS_BY_ID[id]?.price ?? 0)}</span>
                <button onClick={() => toggleAddon(id)} className="min-h-10 px-2 underline">Remove</button>
              </div>
            ))}

            {upsells.length > 0 && (
              <div className="rounded-2xl border border-border bg-cream p-4">
                <div className="text-xs font-medium uppercase tracking-wide text-charcoal/70">
                  Add a little extra
                </div>
                <div className="mt-3 grid sm:grid-cols-3 gap-3">
                  {upsells.map((u) => (
                    <div key={u.slug} className="flex items-center gap-3 rounded-xl bg-oat/60 p-2.5">
                      <img src={u.image} alt="" className="h-14 w-14 rounded-md object-cover bg-oat" loading="lazy" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">{u.name}</div>
                        <div className="text-xs text-muted-foreground">{formatINR(u.price)}</div>
                      </div>
                      <button
                        onClick={() => add({ slug: u.slug, name: u.name, price: u.price, image: u.image })}
                        className="btn btn-secondary"
                      >
                        Add
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Summary */}
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-2xl border border-border bg-cream p-5">
              <div className="font-display text-2xl">Order summary</div>
              <dl className="mt-4 space-y-2 text-sm">
                <Row label="Subtotal" value={formatINR(subtotal)} />
                <Row
                  label="Shipping"
                  value={shipping === 0 ? "Free" : formatINR(shipping)}
                />
                <div className="my-3 border-t border-border" />
                <Row label={<span className="text-base font-medium">Total</span>} value={<span className="text-base font-semibold">{formatINR(total)}</span>} />
              </dl>
              <Link
                to="/checkout"
                className="btn mt-5 w-full"
              >
                Checkout securely
              </Link>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3 w-3" /> Secure checkout</span>
                <span className="inline-flex items-center gap-1"><Truck className="h-3 w-3" /> Ships in 2–3 working days</span>
              </div>
              <div className="mt-4 rounded-lg bg-oat p-3 text-xs text-charcoal/80">
                Made to order. Returns are only for damaged or defective items, reported within 48 hours with an unboxing video.{" "}
                <Link to="/returns" className="underline">See our return policy</Link>.
              </div>
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}

function Row({ label, value }: { label: React.ReactNode; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between">
      <dt className="text-charcoal/80">{label}</dt>
      <dd className="text-charcoal">{value}</dd>
    </div>
  );
}
