import { useDialog } from "@/hooks/use-dialog";
import { Link } from "@tanstack/react-router";
import { Minus, Plus, ShieldCheck, Truck, X, Check } from "lucide-react";
import { FREE_SHIP_THRESHOLD, useCart } from "@/lib/cart";
import { formatINR } from "@/lib/products";
import { shippingFor } from "@/lib/order-totals";
import { PriceSync } from "@/components/PriceSync";
import { ADDONS } from "@/lib/addons";

export function CartDrawer() {
  const {
    open, setOpen, lines, setQty, remove, subtotal,
    addons, toggleAddon, hasAddon,
  } = useCart();

  const remaining = Math.max(0, FREE_SHIP_THRESHOLD - subtotal);
  const progress = Math.min(100, (subtotal / FREE_SHIP_THRESHOLD) * 100);

  const drawerRef = useDialog<HTMLElement>(open, () => setOpen(false));
  if (!open) return null;
  const shipping = shippingFor(subtotal);

  return (
    <div className="fixed inset-0 z-50">
      <PriceSync />
      <div className="absolute inset-0 bg-charcoal/40" onClick={() => setOpen(false)} />
      <aside ref={drawerRef} role="dialog" aria-modal="true" aria-label="Your gift bag" className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-cream shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="font-display text-2xl">Your Gift Bag</div>
          <button onClick={() => setOpen(false)} aria-label="Close bag" className="p-2 -mr-2">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Free shipping bar — anchors AOV */}
        <div className="border-b border-border bg-oat/60 px-5 py-3">
          <div className="text-xs text-charcoal/80">
            {remaining > 0 ? (
              <>You're <span className="font-medium text-charcoal">{formatINR(remaining)}</span> away from free shipping</>
            ) : (
              <span className="font-medium text-success">You've unlocked free shipping</span>
            )}
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-cream">
            <div
              className="h-full rounded-full bg-charcoal transition-[width] duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {lines.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-charcoal/80">Your bag is empty.</p>
              <Link
                to="/shop"
                onClick={() => setOpen(false)}
                className="btn mt-4"
              >
                Browse gifts
              </Link>
            </div>
          ) : (
            <ul className="space-y-4">
              {lines.map((l) => {
                return (
                  <li key={l.slug} className="flex gap-3">
                    <img
                      src={l.image}
                      alt={l.name}
                      width={120}
                      height={120}
                      loading="lazy"
                      className="h-24 w-24 shrink-0 rounded-lg object-cover bg-oat"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex justify-between gap-2">
                        <div className="text-sm font-medium">{l.name}</div>
                        <button
                          onClick={() => remove(l.slug)}
                          className="text-xs text-muted-foreground hover:text-charcoal"
                        >
                          Remove
                        </button>
                      </div>
                      <div className="text-xs text-muted-foreground">{formatINR(l.price)}</div>
                      <div className="mt-2 inline-flex items-center rounded-full border border-border">
                        <button onClick={() => setQty(l.slug, l.qty - 1)} aria-label="Decrease" className="p-2">
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-6 text-center text-sm">{l.qty}</span>
                        <button onClick={() => setQty(l.slug, l.qty + 1)} aria-label="Increase" className="p-2">
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Add-ons / upsells */}
          {lines.length > 0 && (
            <div className="mt-8">
              <div className="text-xs font-medium uppercase tracking-wide text-charcoal/70">
                Make it extra special
              </div>
              <div className="mt-3 space-y-2">
                {ADDONS.map((a) => {
                  const active = hasAddon(a.id);
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => toggleAddon(a.id)}
                      className={`w-full text-left rounded-xl border bg-card p-3 transition ${
                        active ? "border-charcoal ring-1 ring-charcoal" : "border-border hover:bg-oat/40"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border ${
                            active ? "bg-charcoal text-cream border-charcoal" : "border-charcoal/40"
                          }`}
                          aria-hidden
                        >
                          {active && <Check className="h-3.5 w-3.5" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex justify-between gap-2">
                            <div className="text-sm font-medium">{a.name}</div>
                            <div className="text-sm">+{formatINR(a.price)}</div>
                          </div>
                          <div className="text-xs text-charcoal/70">{a.description}</div>
                          {a.note && (
                            <div className="mt-1 text-xs italic text-charcoal/70">{a.note}</div>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {lines.length > 0 && (
          <div className="border-t border-border bg-cream px-5 py-4">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="font-medium">{formatINR(subtotal)}</span>
            </div>
            {addons.length > 0 && (
              <div className="mt-1 text-xs text-charcoal/70">
                Includes {addons.length} add-on{addons.length > 1 ? "s" : ""}
              </div>
            )}
            <div className="mt-1 text-xs text-muted-foreground">
              Shipping: {shipping === 0 ? "Free" : formatINR(shipping)}
            </div>
            <Link
              to="/checkout"
              onClick={() => setOpen(false)}
              className="btn mt-4 w-full"
            >
              Checkout · {formatINR(subtotal + shipping)}
            </Link>
            <div className="mt-3 flex items-center justify-center gap-4 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5" /> Secure checkout</span>
              <span className="inline-flex items-center gap-1"><Truck className="h-3.5 w-3.5" /> Ships in 2–3 working days</span>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
