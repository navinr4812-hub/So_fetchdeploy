import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { CollectionPage } from "@/components/CollectionPage";
import { useProducts } from "@/lib/products-store";

const searchParamsSchema = z.object({
  q: z.string().optional().default(""),
});

export const Route = createFileRoute("/search")({
  validateSearch: (search) => searchParamsSchema.parse(search),
  head: () => ({
    meta: [
      { title: "Search — So Fetch" },
      {
        name: "description",
        content: "Search handmade crochet bouquets, plushies, keychains & more.",
      },
    ],
  }),
  component: SearchPage,
});

function SearchPage() {
  const { q } = Route.useSearch() as { q: string };
  const { products, loading } = useProducts();
  const navigate = Route.useNavigate();
  const query = q.trim();

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return products;
    const terms = needle.split(/\s+/).filter(Boolean);
    return products.filter((p) => {
      const haystack = [
        p.name,
        p.tagline,
        p.description,
        p.category,
        ...(p.occasions ?? []),
        ...(p.perfectFor ?? []),
      ]
        .join(" ")
        .toLowerCase();
      return terms.every((t: string) => haystack.includes(t));
    });
  }, [products, q]);

  return (
    <CollectionPage
      key={query}
      eyebrow="Search"
      plainTitle
      title={query ? `Results for “${query}”` : "Search gifts"}
      sub={query ? undefined : "search by name, type or occasion, or browse everything below."}
      products={results}
      loading={loading}
      extra={
        <form
          role="search"
          className="mt-5 flex max-w-xl gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const next = String(new FormData(e.currentTarget).get("q") ?? "").trim();
            navigate({ search: { q: next } });
          }}
        >
          <input
            key={query}
            type="search"
            name="q"
            defaultValue={query}
            aria-label="Search gifts"
            placeholder="try “bouquet” or “birthday”"
            className="h-11 min-w-0 flex-1 rounded-full border border-charcoal/30 bg-white px-4 text-base text-charcoal focus-visible:outline-2 focus-visible:outline-charcoal"
          />
          <button
            type="submit"
            className="min-h-11 rounded-full bg-charcoal px-5 text-sm font-medium text-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-charcoal"
          >
            search
          </button>
        </form>
      }
      emptyState={
        query ? (
          <div className="py-16 text-center">
            <h2 className="break-words font-display text-2xl text-charcoal">
              no gifts match “{query}”
            </h2>
            <p className="mt-2 text-sm text-charcoal/80">
              check the spelling or try a shorter word.
            </p>
            <Link
              to="/shop"
              className="mt-6 inline-flex min-h-11 items-center rounded-full bg-charcoal px-6 text-sm font-medium text-cream"
            >
              shop all gifts
            </Link>
          </div>
        ) : undefined
      }
    />
  );
}
