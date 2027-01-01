import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useServerFn } from "@tanstack/react-start";
import { listStorefrontProducts } from "./storefront.functions";
import { adaptDbProduct } from "./product-adapter";
import type { Product } from "./products";

interface ProductsCtx {
  products: Product[];
  bySlug: Map<string, Product>;
  /** True until the first request settles, and again while retrying. */
  loading: boolean;
  /** True when the catalog request failed or timed out. */
  error: boolean;
  retry: () => void;
  ensureLoaded: () => void;
}

const LOAD_TIMEOUT_MS = 15_000;

const Ctx = createContext<ProductsCtx | null>(null);

// Note: this provider does NOT fetch on mount. It sits near the root (so any
// page *can* use it), but the full product catalog is only fetched the first
// time some component actually calls useProducts() — e.g. the shop/category
// pages. Pages like home, about, contact, or a single product page never
// trigger this network request at all, since they don't consume it.
export function ProductsProvider({ children }: { children: ReactNode }) {
  const fetchProducts = useServerFn(listStorefrontProducts);
  const [products, setProducts] = useState<Product[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const startedRef = useRef(false);

  const load = useCallback(async () => {
    setStatus("loading");
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const res = await Promise.race([
        fetchProducts(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error("timeout")), LOAD_TIMEOUT_MS);
        }),
      ]);
      setProducts((res.products ?? []).map(adaptDbProduct));
      setStatus("ready");
    } catch {
      setStatus("error");
    } finally {
      clearTimeout(timer);
    }
  }, [fetchProducts]);

  const ensureLoaded = useCallback(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const retry = useCallback(() => void load(), [load]);
  const loading = status === "idle" || status === "loading";
  const error = status === "error";

  const bySlug = useMemo(() => new Map(products.map((p) => [p.slug, p])), [products]);

  return (
    <Ctx.Provider value={{ products, bySlug, loading, error, retry, ensureLoaded }}>
      {children}
    </Ctx.Provider>
  );
}

export function useProducts() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useProducts must be used within ProductsProvider");
  // Kick off the (once-only) fetch lazily, on first actual use.
  useEffect(() => {
    v.ensureLoaded();
  }, [v.ensureLoaded]);
  return v;
}
