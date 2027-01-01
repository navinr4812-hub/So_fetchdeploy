import { useDialog } from "@/hooks/use-dialog";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, ChevronDown, Heart, Home, Menu, Search, ShoppingBag, Sparkles, X } from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";

import { useCart } from "@/lib/cart";
import { OCCASIONS, BUDGETS } from "@/lib/products";

const CATEGORIES: { label: string; to: string }[] = [
  { label: "bouquets", to: "/bouquets" },
  { label: "plushie bouquets", to: "/plushie-bouquets" },
  { label: "plushies", to: "/plushies" },
  { label: "single flowers", to: "/single-flowers" },
  { label: "keychains", to: "/keychains" },
];

const FEATURED_LINKS: { label: string; to: string }[] = [
  { label: "best sellers", to: "/best-sellers" },
  { label: "featured", to: "/featured" },
  { label: "grand gesture", to: "/occasion/grand-gestures" },
];

// Desktop dropdown, shared by category / occasion / budget so the three
// behave identically (hover-to-open, same panel styling).
function NavDropdown({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="relative group" onKeyDown={(e) => e.key === "Escape" && (document.activeElement as HTMLElement).blur()}>
      <button className="rounded-full px-3 py-1.5 text-sm text-charcoal/75 hover:bg-blush hover:text-charcoal transition">
        {label}
      </button>
      <div className="absolute left-1/2 top-full hidden -translate-x-1/2 pt-3 group-hover:block group-focus-within:block z-50">
        <div className="min-w-[200px] rounded-2xl border border-border bg-white p-2 shadow-lg">
          {children}
        </div>
      </div>
    </div>
  );
}

function DropdownLink({ to, search, children }: { to: string; search?: Record<string, number>; children: ReactNode }) {
  return (
    <Link
      to={to}
      search={search}
      className="block rounded-xl px-3 py-2 text-sm text-charcoal/80 hover:bg-blush hover:text-charcoal transition"
    >
      {children}
    </Link>
  );
}

// Mobile drawer section that starts collapsed and expands on tap, with a
// small rotating arrow to signal it's a dropdown (matches the site's
// rounded, cute UI language used elsewhere in the drawer).
function MobileAccordionSection({
  label,
  links,
  onNavigate,
}: {
  label: string;
  links: { label: string; to: string; search?: Record<string, number> }[];
  onNavigate: () => void;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="mt-6">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between rounded-2xl px-4 py-1 text-xs font-medium uppercase tracking-wide text-charcoal/70"
      >
        {label}
        <span
          className={`grid h-5 w-5 place-items-center rounded-full bg-blush transition-transform duration-200 ${expanded ? "rotate-180" : ""}`}
        >
          <ChevronDown className="h-3 w-3 text-hotpink" strokeWidth={3} />
        </span>
      </button>
      {expanded && (
        <div className="mt-2 space-y-1">
          {links.map((l) => (
            <Link
              key={l.label}
              to={l.to}
              search={l.search}
              onClick={onNavigate}
              className="block rounded-2xl px-4 py-3 text-sm hover:bg-blush"
            >
              {l.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function Header() {
  const [open, setOpen] = useState(false);
  const menuRef = useDialog<HTMLDivElement>(open, () => setOpen(false));
  const [query, setQuery] = useState("");
  const { count, setOpen: openCart } = useCart();
  const navigate = useNavigate();

  const submitSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    navigate({ to: "/search", search: { q } });
    setOpen(false);
  };

  // Lock body scroll while the mobile drawer is open so finger-drags scroll
  // the drawer, not the page underneath.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const budgetLinks = BUDGETS.map((b) => ({
    label: b.label,
    to: "/shop",
    search: { ...(b.min != null ? { minPrice: b.min } : {}), ...(b.max != null ? { maxPrice: b.max } : {}) },
  }));

  const occasionLinks = OCCASIONS.map((o) => ({ label: o.label, to: `/occasion/${o.slug}` }));

  return (
    <header className="sticky top-0 z-40 bg-cream md:bg-cream/90 md:backdrop-blur-md border-b border-charcoal/5 shadow-sm md:shadow-none">
      <div className="container-page flex items-center gap-4 py-3 md:py-4">
        <button
          aria-label="Open menu"
          className="md:hidden -ml-2 p-2"
          onClick={() => setOpen(true)}
        >
          <Menu className="h-6 w-6" />
        </button>

        <Link to="/" className="flex items-center gap-2 shrink-0">
          <span className="grid h-9 w-9 place-items-center rounded-2xl bg-hotpink shadow-sm">
            <Heart className="h-5 w-5 fill-white text-white" />
          </span>
          <span className="font-display text-2xl md:text-[28px] font-bold tracking-tight text-charcoal">
            so fetch
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-1 ml-4">
          <Link
            to="/"
            className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm text-charcoal/75 hover:bg-blush hover:text-charcoal transition"
            activeProps={{ className: "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm bg-hotpink text-white font-medium" }}
          >
            <span className="grid h-4 w-4 place-items-center rounded-full bg-white/70">
              <Home className="h-2.5 w-2.5 text-hotpink" strokeWidth={3} />
            </span>
            home
          </Link>

          <NavDropdown label="shop by category">
            <DropdownLink to="/shop">all categories</DropdownLink>
            {CATEGORIES.map((c) => (
              <DropdownLink key={c.to} to={c.to}>{c.label}</DropdownLink>
            ))}
          </NavDropdown>

          <NavDropdown label="shop by occasion">
            {occasionLinks.map((o) => (
              <DropdownLink key={o.to} to={o.to}>{o.label}</DropdownLink>
            ))}
          </NavDropdown>

          <NavDropdown label="shop by budget">
            {budgetLinks.map((b) => (
              <DropdownLink key={b.label} to={b.to} search={b.search}>{b.label}</DropdownLink>
            ))}
          </NavDropdown>

          {/* Featured — visually distinct chip so it reads as the "special" pick */}
          <div className="relative group ml-1">
            <button
              className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm text-charcoal shadow-sm transition hover:shadow-md"
              style={{ backgroundImage: "linear-gradient(120deg, #ffd9a8 0%, #ffb3d1 45%, #e8b6ff 100%)" }}
            >
              <Sparkles className="h-3.5 w-3.5 text-hotpink" />
              featured
            </button>
            <div className="absolute left-1/2 top-full hidden -translate-x-1/2 pt-3 group-hover:block group-focus-within:block z-50">
              <div className="min-w-[200px] rounded-2xl border border-border bg-white p-2 shadow-lg">
                {FEATURED_LINKS.map((f) => (
                  <DropdownLink key={f.to} to={f.to}>{f.label}</DropdownLink>
                ))}
              </div>
            </div>
          </div>

          <Link
            to="/track-order"
            className="rounded-full px-3 py-1.5 text-sm text-charcoal/75 hover:bg-blush hover:text-charcoal transition"
            activeProps={{ className: "rounded-full px-3 py-1.5 text-sm bg-hotpink text-white font-medium" }}
          >
            track order
          </Link>
          <Link
            to="/contact"
            className="rounded-full px-3 py-1.5 text-sm text-charcoal/75 hover:bg-blush hover:text-charcoal transition"
            activeProps={{ className: "rounded-full px-3 py-1.5 text-sm bg-hotpink text-white font-medium" }}
          >
            contact us
          </Link>
        </nav>

        <div className="hidden md:flex flex-1 max-w-xl mx-auto">
          <form onSubmit={submitSearch} className="flex items-center gap-2 w-full rounded-full bg-[color:var(--blush)] px-5 py-2.5">
            <Search className="h-4 w-4 text-hotpink shrink-0" />
            <input
              type="search"
              aria-label="Search gifts"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="search for cute, dreamy, gifty things ✨"
              className="w-full bg-transparent text-sm text-charcoal placeholder:text-charcoal/70 focus:outline-none"
            />
            {query.trim().length > 0 && (
              <button
                type="submit"
                aria-label="Search"
                className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-hotpink text-white transition hover:bg-hotpink/90"
              >
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </form>
        </div>

        <button
          aria-label={`Open bag, ${count} items`}
          onClick={() => openCart(true)}
          className="relative -mr-2 p-2 ml-auto"
        >
          <ShoppingBag className="h-6 w-6 text-charcoal" />
          {count > 0 && (
            <span
              key={count}
              className="animate-badge-pop absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-hotpink px-1 text-xs font-medium text-white"
            >
              {count}
            </span>
          )}
        </button>
      </div>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-charcoal/30" onClick={() => setOpen(false)} />
          <div ref={menuRef} role="dialog" aria-modal="true" aria-label="Menu" className="absolute left-0 top-0 h-full w-[82%] max-w-sm bg-cream p-5 overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch]">

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-hotpink">
                  <Heart className="h-4 w-4 fill-white text-white" />
                </span>
                <span className="font-display text-2xl font-bold">so fetch</span>
              </div>
              <button aria-label="Close menu" onClick={() => setOpen(false)} className="p-2 -mr-2">
                <X className="h-6 w-6" />
              </button>
            </div>
            <form onSubmit={submitSearch} className="mt-6 flex items-center gap-2 rounded-full bg-blush px-4 py-2.5">
              <Search className="h-4 w-4 text-hotpink shrink-0" />
              <input
                type="search"
                aria-label="Search gifts"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="search cute things ✨"
                className="w-full bg-transparent text-sm placeholder:text-charcoal/70 focus:outline-none"
              />
              {query.trim().length > 0 && (
                <button
                  type="submit"
                  aria-label="Search"
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-hotpink text-white transition hover:bg-hotpink/90"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </form>

            <Link
              to="/"
              onClick={() => setOpen(false)}
              className="mt-6 flex items-center gap-2 rounded-2xl px-4 py-3 text-sm hover:bg-blush"
            >
              <span className="grid h-6 w-6 place-items-center rounded-full bg-blush">
                <Home className="h-3.5 w-3.5 text-hotpink" strokeWidth={3} />
              </span>
              home
            </Link>

            <MobileAccordionSection
              label="shop by category"
              onNavigate={() => setOpen(false)}
              links={[{ label: "all categories", to: "/shop" }, ...CATEGORIES]}
            />
            <MobileAccordionSection
              label="shop by occasion"
              onNavigate={() => setOpen(false)}
              links={occasionLinks}
            />
            <MobileAccordionSection
              label="shop by budget"
              onNavigate={() => setOpen(false)}
              links={budgetLinks}
            />

            <div className="mt-6">
              <div className="px-4 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-hotpink">
                <Sparkles className="h-3 w-3" /> featured
              </div>
              <div className="mt-2 space-y-1">
                {FEATURED_LINKS.map((f) => (
                  <Link
                    key={f.to}
                    to={f.to}
                    onClick={() => setOpen(false)}
                    className="block rounded-2xl px-4 py-3 text-sm font-medium text-charcoal"
                    style={{ backgroundImage: "linear-gradient(120deg, #ffe9d6 0%, #ffe0ec 50%, #f3e3ff 100%)" }}
                  >
                    {f.label}
                  </Link>
                ))}
              </div>
            </div>

            <div className="mt-6 border-t border-border pt-4 space-y-1 text-sm">
              <Link to="/track-order" onClick={() => setOpen(false)} className="block px-4 py-3">track order</Link>
              <Link to="/contact" onClick={() => setOpen(false)} className="block px-4 py-3">contact us</Link>
              <Link to="/about" onClick={() => setOpen(false)} className="block px-4 py-3">about</Link>
              <Link to="/faq" onClick={() => setOpen(false)} className="block px-4 py-3">faq</Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
