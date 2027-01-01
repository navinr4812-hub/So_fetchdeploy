import { Link, useLocation } from "@tanstack/react-router";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { ProductCard } from "@/components/ProductCard";
import type { Product } from "@/lib/products";
import { BUDGETS } from "@/lib/products";
import { useProducts } from "@/lib/products-store";

type Sort = "featured" | "low" | "high";
type Tag = "bestSeller" | "featured" | "grandGesture";

const TAG_OPTIONS: { key: Tag; label: string }[] = [
  { key: "bestSeller", label: "best sellers" },
  { key: "featured", label: "featured" },
  { key: "grandGesture", label: "grand gesture" },
];

const GRID = "grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4";
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-charcoal";
const SELECT = `h-11 w-full min-w-0 rounded-full border border-charcoal/20 bg-white px-4 text-base text-charcoal disabled:opacity-50 sm:w-auto sm:text-sm ${FOCUS}`;
const PRIMARY = `inline-flex min-h-11 items-center rounded-full bg-charcoal px-6 text-sm font-medium text-cream ${FOCUS}`;

function StateMessage({
  title,
  text,
  alert,
  children,
}: {
  title: string;
  text: string;
  alert?: boolean;
  children?: ReactNode;
}) {
  return (
    <div role={alert ? "alert" : undefined} className="mx-auto max-w-md py-16 text-center">
      <h2 className="break-words font-display text-2xl text-charcoal">{title}</h2>
      <p className="mt-2 text-sm text-charcoal/80">{text}</p>
      <div className="mt-6 flex flex-col items-center gap-3">{children}</div>
    </div>
  );
}

const isGrandGesture = (p: Product) =>
  !!p.grandGesture || (p.occasions ?? []).includes("grand-gestures");

export function CollectionPage({
  eyebrow,
  title,
  sub,
  products: list,
  loading = false,
  showTagFilters = true,
  plainTitle = false,
  budgetIdx: controlledBudget,
  onBudgetChange,
  emptyState,
  extra,
}: {
  eyebrow?: string;
  title: string;
  sub?: string;
  products: Product[];
  loading?: boolean;
  /** Hide the best seller / featured / grand gesture pill row — used on pages
   * that are already scoped to one of those tags (e.g. /best-sellers, or an
   * occasion page), where re-offering the same filter is redundant/confusing. */
  showTagFilters?: boolean;
  /** Show the title as written, without the script accent on the last word. */
  plainTitle?: boolean;
  /** Pass both to keep the price filter outside this component (e.g. in the URL).
   * -1 is any price; -2 is a custom range that matches no preset. */
  budgetIdx?: number;
  onBudgetChange?: (index: number) => void;
  /** Replaces the default message when `products` is empty. */
  emptyState?: ReactNode;
  /** Rendered under the heading. */
  extra?: ReactNode;
}) {
  const [sort, setSort] = useState<Sort>("featured");
  const [activeTags, setActiveTags] = useState<Tag[]>([]);
  const [ownBudget, setOwnBudget] = useState<number>(-1); // -1 = any price
  const budgetIdx = controlledBudget ?? ownBudget;
  const setBudgetIdx = onBudgetChange ?? setOwnBudget;
  const { error, retry } = useProducts();
  const { pathname } = useLocation();
  const priceRef = useRef<HTMLSelectElement>(null);

  const filtersActive = activeTags.length > 0 || budgetIdx !== -1;
  const clearFilters = () => {
    setActiveTags([]);
    setBudgetIdx(-1);
    // The clear button disappears, so keep keyboard users on the filters.
    priceRef.current?.focus();
  };

  const toggleTag = (t: Tag) => {
    setActiveTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  };

  const budget = budgetIdx >= 0 ? BUDGETS[budgetIdx] : undefined;

  const filteredSorted = useMemo(() => {
    let out = list;
    if (activeTags.length > 0) {
      out = out.filter((p) =>
        activeTags.some((t) =>
          t === "bestSeller" ? p.bestSeller : t === "featured" ? p.featured : isGrandGesture(p),
        ),
      );
    }
    if (budget) {
      out = out.filter((p) => {
        if (budget.min != null && p.price < budget.min) return false;
        if (budget.max != null && p.price >= budget.max) return false;
        return true;
      });
    }
    return [...out].sort((a, b) => {
      if (sort === "low") return a.price - b.price;
      if (sort === "high") return b.price - a.price;
      return (b.bestSeller ? 1 : 0) - (a.bestSeller ? 1 : 0);
    });
  }, [list, activeTags, budget, sort]);

  // Split title: last word becomes script hot-pink accent
  const words = title.split(" ");
  const head = words.slice(0, -1).join(" ");
  const accent = words[words.length - 1];

  const failed = error && list.length === 0;
  const empty = !loading && !failed && list.length === 0;
  const count = `${filteredSorted.length} ${filteredSorted.length === 1 ? "gift" : "gifts"}`;

  return (
    <>
      <section className="container-page pt-4">
        <div className="rounded-[2rem] surface-dream px-8 py-10 md:px-12 md:py-14">
          {eyebrow && (
            <div className="inline-flex items-center gap-2 rounded-full bg-white/70 px-3 py-1 text-[11px] uppercase tracking-wider text-hotpink">
              ✿ {eyebrow}
            </div>
          )}
          <h1 className="mt-4 break-words font-display text-4xl md:text-6xl font-bold text-charcoal">
            {plainTitle ? (
              title
            ) : (
              <>
                {head}{" "}
                <span className="font-script italic text-hotpink text-5xl md:text-7xl">
                  {accent.toLowerCase()}
                </span>
              </>
            )}
          </h1>
          {sub && (
            <p className="mt-3 max-w-[52ch] text-base text-charcoal/75">{sub.toLowerCase()}</p>
          )}
          {extra}
        </div>
      </section>

      {!failed && !empty && (
        <section aria-label="Filter and sort gifts" className="container-page mt-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end">
              {showTagFilters && (
                <fieldset disabled={loading} className="min-w-0 disabled:opacity-50">
                  <legend className="mb-1 text-xs font-medium text-charcoal/80">show only</legend>
                  <div className="flex flex-wrap gap-2">
                    {TAG_OPTIONS.map((t) => {
                      const active = activeTags.includes(t.key);
                      return (
                        <button
                          key={t.key}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleTag(t.key)}
                          className={`min-h-11 rounded-full border px-4 text-sm whitespace-nowrap ${FOCUS} ${
                            active
                              ? "border-charcoal bg-charcoal text-cream"
                              : "border-charcoal/20 bg-white text-charcoal hover:bg-blush"
                          }`}
                        >
                          {active && <span aria-hidden="true">✓ </span>}
                          {t.label}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              )}
            </div>
            <div className="grid gap-3 min-[440px]:grid-cols-2 sm:flex">
              <div className="flex min-w-0 flex-col gap-1 text-xs font-medium text-charcoal/80">
                <label htmlFor="filter-price">price</label>
                <select
                  id="filter-price"
                  ref={priceRef}
                  value={budgetIdx}
                  disabled={loading}
                  onChange={(e) => setBudgetIdx(Number(e.target.value))}
                  className={SELECT}
                >
                  <option value={-1}>any price</option>
                  {budgetIdx === -2 && <option value={-2}>custom range</option>}
                  {BUDGETS.map((b, i) => (
                    <option key={b.label} value={i}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex min-w-0 flex-col gap-1 text-xs font-medium text-charcoal/80">
                <label htmlFor="filter-sort">sort by</label>
                <select
                  id="filter-sort"
                  value={sort}
                  disabled={loading}
                  onChange={(e) => setSort(e.target.value as Sort)}
                  className={SELECT}
                >
                  <option value="featured">best sellers first</option>
                  <option value="low">price: low to high</option>
                  <option value="high">price: high to low</option>
                </select>
              </div>
            </div>
          </div>
          <div className="mt-3 flex min-h-11 items-center justify-between gap-3 text-sm text-charcoal/80">
            <p role="status">{loading ? "loading gifts…" : count}</p>
            {filtersActive && filteredSorted.length > 0 && (
              <button
                type="button"
                onClick={clearFilters}
                className={`min-h-11 rounded-full px-3 font-medium underline ${FOCUS}`}
              >
                clear filters
              </button>
            )}
          </div>
        </section>
      )}

      <section aria-busy={loading} className="container-page pt-4 pb-8 md:pb-12">
        {loading ? (
          <div aria-hidden="true" className={GRID}>
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="animate-pulse motion-reduce:animate-none">
                <div className="aspect-[3/4] w-full rounded-3xl bg-blush" />
                <div className="mt-3 h-4 w-3/4 rounded-full bg-blush" />
                <div className="mt-2 h-5 w-1/3 rounded-full bg-blush" />
              </div>
            ))}
          </div>
        ) : failed ? (
          <StateMessage
            alert
            title="we couldn’t load the gifts"
            text="check your connection, then try again."
          >
            <button type="button" onClick={retry} className={PRIMARY}>
              try again
            </button>
          </StateMessage>
        ) : empty ? (
          (emptyState ?? (
            <StateMessage
              title="no gifts here yet"
              text="there’s nothing listed on this page right now."
            >
              {pathname === "/shop" ? (
                <Link to="/contact" className={PRIMARY}>
                  contact us
                </Link>
              ) : (
                <Link to="/shop" className={PRIMARY}>
                  shop all gifts
                </Link>
              )}
            </StateMessage>
          ))
        ) : filteredSorted.length === 0 ? (
          <StateMessage
            title="no gifts match these filters"
            text="try another price range, or clear the filters."
          >
            <button type="button" onClick={clearFilters} className={PRIMARY}>
              clear filters
            </button>
          </StateMessage>
        ) : (
          <div className={GRID}>
            {filteredSorted.map((p, i) => (
              <ProductCard key={p.slug} product={p} priority={i < 4} aspectClass="aspect-[3/4]" />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
