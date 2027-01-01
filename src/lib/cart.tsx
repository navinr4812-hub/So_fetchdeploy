import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ADDONS_BY_ID, type AddonId } from "./addons";
import { FREE_SHIP_THRESHOLD, MAX_QTY } from "./order-totals";

// A minimal product shape the cart needs — passed in at add-time so the cart
// never has to depend on the full product catalog being loaded.
export interface CartableProduct {
  slug: string;
  name: string;
  price: number;
  image?: string;
}

export interface CartLine {
  slug: string;
  qty: number;
  giftNote?: string;
  // Denormalized snapshot of the product at the time it was added, so the
  // cart (and the ever-present cart drawer) can render totals and line
  // items instantly, without waiting on a full product-catalog fetch.
  name: string;
  price: number;
  image?: string;
}

// ── Split into two contexts on purpose ──────────────────────────────────
// Every ProductCard on a listing page (there can be dozens) only ever needs
// the `add` action — it never reads lines/count/subtotal/open. If those all
// lived in one context object, then adding *one* item, changing a quantity,
// or opening the drawer would re-render *every* product card on the page
// (React re-renders every consumer of a context when its value changes,
// regardless of which fields that consumer actually reads). That's exactly
// what was making clicks feel sluggish on pages with lots of cards.
//
// Actions (add/remove/setQty/...) are built with stable useCallback
// references and essentially never change identity, so components that only
// need to fire an action (ProductCard, the product detail page's buttons)
// subscribe to CartActionsCtx via useCartActions() and are left alone by
// cart state changes elsewhere on the page.
//
// Components that actually render cart contents/totals (the drawer, the
// cart page, checkout, the header's item count) use useCart(), which reads
// both contexts and re-renders when the state actually changes — which is
// exactly what they want.

interface CartActions {
  add: (product: CartableProduct, qty?: number) => void;
  buyNow: (product: CartableProduct, qty?: number) => void;
  remove: (slug: string) => void;
  setQty: (slug: string, qty: number) => void;
  setGiftNote: (slug: string, note: string) => void;
  clear: () => void;
  syncPrices: (bySlug: Map<string, { price: number }>) => void;
  toggleAddon: (id: AddonId) => void;
  setOpen: (v: boolean) => void;
}

interface CartState {
  lines: CartLine[];
  count: number;
  subtotal: number;
  addons: AddonId[];
  hasAddon: (id: AddonId) => boolean;
  addonsTotal: number;
  open: boolean;
  /** False until the saved bag has been read from this device. */
  ready: boolean;
}

type CartCtx = CartActions & CartState;

const ActionsCtx = createContext<CartActions | null>(null);
const StateCtx = createContext<CartState | null>(null);

// Bumped to v2: cart lines now carry a denormalized name/price/image so the
// cart never needs the full product catalog loaded. Old v1 carts (missing
// those fields) are intentionally not migrated — they'd show NaN prices.
const KEY = "sofetch.cart.v2";
const ADDONS_KEY = "sofetch.addons.v1";

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [addons, setAddons] = useState<AddonId[]>([]);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setLines(JSON.parse(raw));
      const a = localStorage.getItem(ADDONS_KEY);
      if (a) setAddons((JSON.parse(a) as AddonId[]).filter((id) => id in ADDONS_BY_ID));
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(lines));
    } catch {}
  }, [lines]);

  useEffect(() => {
    try {
      localStorage.setItem(ADDONS_KEY, JSON.stringify(addons));
    } catch {}
  }, [addons]);

  const syncPrices = useCallback((bySlug: Map<string, { price: number }>) => {
    setLines((prev) => {
      let changed = false;
      const next = prev.map((l) => {
        const price = bySlug.get(l.slug)?.price;
        if (price === undefined || price === l.price) return l;
        changed = true;
        return { ...l, price };
      });
      return changed ? next : prev;
    });
  }, []);

  const add = useCallback((product: CartableProduct, qty = 1) => {
    setLines((prev) => {
      const existing = prev.find((l) => l.slug === product.slug);
      if (existing) return prev.map((l) => (l.slug === product.slug ? { ...l, qty: Math.min(MAX_QTY, l.qty + qty) } : l));
      return [
        ...prev,
        { slug: product.slug, qty, name: product.name, price: product.price, image: product.image },
      ];
    });
    // A toast confirms the add without yanking the person out of whatever
    // they were browsing — the drawer only opens if they tap "View bag".
    toast(`${product.name} added to your bag ✿`, {
      action: { label: "View bag", onClick: () => setOpen(true) },
    });
  }, []);

  // Buy Now: make sure the item is in the bag at this quantity, without adding
  // it a second time, and without a toast (the person is going to checkout).
  const buyNow = useCallback((product: CartableProduct, qty = 1) => {
    setLines((prev) => {
      if (prev.some((l) => l.slug === product.slug)) {
        return prev.map((l) => (l.slug === product.slug ? { ...l, qty: Math.max(l.qty, qty) } : l));
      }
      return [...prev, { slug: product.slug, qty, name: product.name, price: product.price, image: product.image }];
    });
  }, []);

  const remove = useCallback((slug: string) => {
    setLines((prev) => prev.filter((l) => l.slug !== slug));
  }, []);

  const setQty = useCallback((slug: string, qty: number) => {
    if (qty <= 0) return remove(slug);
    setLines((prev) => prev.map((l) => (l.slug === slug ? { ...l, qty: Math.min(MAX_QTY, qty) } : l)));
  }, [remove]);

  const setGiftNote = useCallback((slug: string, note: string) => {
    setLines((prev) => prev.map((l) => (l.slug === slug ? { ...l, giftNote: note } : l)));
  }, []);

  const clear = useCallback(() => {
    setLines([]);
    setAddons([]);
  }, []);

  const toggleAddon = useCallback((id: AddonId) => {
    setAddons((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }, []);

  const hasAddon = useCallback((id: AddonId) => addons.includes(id), [addons]);

  const { count, productSubtotal } = useMemo(() => {
    let c = 0;
    let s = 0;
    for (const l of lines) {
      c += l.qty;
      s += l.price * l.qty;
    }
    return { count: c, productSubtotal: s };
  }, [lines]);

  const addonsTotal = useMemo(
    () => (lines.length ? addons : []).reduce((sum, id) => sum + (ADDONS_BY_ID[id]?.price ?? 0), 0),
    [addons, lines.length],
  );

  // Subtotal includes add-ons so shipping-threshold and totals stay consistent.
  const subtotal = productSubtotal + addonsTotal;

  // Stable across (almost) every render — every field here is a useCallback
  // with unchanging deps, or the raw setState setter (React guarantees that
  // never changes identity). This context value effectively never changes
  // after mount, so components subscribed only to it are never re-rendered
  // by cart activity elsewhere.
  const actions: CartActions = useMemo(
    () => ({ add, buyNow, remove, setQty, setGiftNote, clear, syncPrices, toggleAddon, setOpen }),
    [add, buyNow, remove, setQty, setGiftNote, clear, syncPrices, toggleAddon],
  );

  const state: CartState = useMemo(
    () => ({ lines, count, subtotal, addons, hasAddon, addonsTotal, open, ready }),
    [lines, count, subtotal, addons, hasAddon, addonsTotal, open, ready],
  );

  return (
    <ActionsCtx.Provider value={actions}>
      <StateCtx.Provider value={state}>{children}</StateCtx.Provider>
    </ActionsCtx.Provider>
  );
}

// Full access — for components that actually render cart contents/totals
// (drawer, cart page, checkout, header badge). Re-renders when cart state
// changes, which is what these components want.
export function useCart(): CartCtx {
  const actions = useContext(ActionsCtx);
  const state = useContext(StateCtx);
  if (!actions || !state) throw new Error("useCart outside CartProvider");
  return { ...actions, ...state };
}

// Actions-only — for components that just need to fire `add`/`remove`/etc.
// (product cards, add-to-cart buttons). Does NOT re-render when cart state
// changes elsewhere on the page.
export function useCartActions(): CartActions {
  const actions = useContext(ActionsCtx);
  if (!actions) throw new Error("useCartActions outside CartProvider");
  return actions;
}

export { FREE_SHIP_THRESHOLD };
