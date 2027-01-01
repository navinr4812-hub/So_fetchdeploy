import { createFileRoute, Link, notFound, useRouter } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { ProductCard } from "@/components/ProductCard";
import { getCollectionBySlug } from "@/lib/admin-collections.functions";
import { adaptDbProduct } from "@/lib/product-adapter";

export const Route = createFileRoute("/collections/$slug")({
  head: ({ params }) => ({
    meta: [
      { title: `${params.slug.replace(/-/g, " ")} — So Fetch` },
      { name: "description", content: "Curated handmade gifts from So Fetch." },
    ],
  }),
  // No fallback products: a failed lookup shows an error, an unknown link shows "not found".
  loader: async ({ params }) => {
    const result = await getCollectionBySlug({ data: { slug: params.slug } });
    if (!result.collection) throw notFound();
    return result;
  },
  component: CollectionSlugPage,
  errorComponent: CollectionError,
  notFoundComponent: () => (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="text-center">
        <h1 className="font-display text-4xl text-charcoal">Collection not found</h1>
        <Link to="/shop" className="mt-4 inline-block text-sm underline">
          Browse all gifts →
        </Link>
      </div>
    </div>
  ),
});

type Sort = "featured" | "low" | "high" | "newest";

function CollectionError() {
  const router = useRouter();
  return (
    <div role="alert" className="flex min-h-[60vh] items-center justify-center px-4">
      <div className="text-center">
        <h1 className="font-display text-2xl text-charcoal">We couldn’t load this collection</h1>
        <p className="mt-2 text-sm text-charcoal/80">Check your connection, then try again.</p>
        <button
          type="button"
          onClick={() => router.invalidate()}
          className="mt-5 min-h-11 rounded-full bg-charcoal px-6 text-sm font-medium text-cream"
        >
          Try again
        </button>
      </div>
    </div>
  );
}

function CollectionSlugPage() {
  const { collection, products: dbProducts } = Route.useLoaderData() as Awaited<
    ReturnType<typeof getCollectionBySlug>
  >;
  const [sort, setSort] = useState<Sort>("featured");

  const products = useMemo(() => dbProducts.map(adaptDbProduct), [dbProducts]);

  const sorted = useMemo(() => {
    return [...products].sort((a, b) => {
      if (sort === "low") return a.price - b.price;
      if (sort === "high") return b.price - a.price;
      if (sort === "newest") return 0; // DB already ordered by created_at desc
      return (b.bestSeller ? 1 : 0) - (a.bestSeller ? 1 : 0);
    });
  }, [products, sort]);

  const title = collection?.name ?? "Collection";
  const description = collection?.description ?? "";
  const bannerImage = collection?.banner_image;

  return (
    <>
      {/* ── Banner ──────────────────────────────────── */}
      <section className="relative overflow-hidden surface-oat">
        {bannerImage && (
          <div className="absolute inset-0">
            <img src={bannerImage} alt={title} className="h-full w-full object-cover opacity-20" />
          </div>
        )}
        <div className="container-page relative py-12 text-center md:py-20">
          <div className="text-xs uppercase tracking-wider text-charcoal/70">Collection</div>
          <h1 className="mt-2 font-display text-4xl text-charcoal md:text-5xl">{title}</h1>
          {description && (
            <p className="mx-auto mt-3 max-w-[52ch] text-charcoal/75">{description}</p>
          )}
        </div>
      </section>

      {/* ── Toolbar ─────────────────────────────────── */}
      <div className="sticky top-[57px] z-30 border-b border-border bg-cream md:top-[69px]">
        <div className="container-page flex items-center justify-between py-3">
          <div className="text-xs text-muted-foreground">{sorted.length} gifts</div>
          <label className="flex items-center gap-2 text-xs text-charcoal/80">
            Sort
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className="rounded-full border border-border bg-cream px-3 py-1.5 text-xs"
            >
              <option value="featured">Best sellers first</option>
              <option value="low">Price: Low to High</option>
              <option value="high">Price: High to Low</option>
              <option value="newest">Newest</option>
            </select>
          </label>
        </div>
      </div>

      {/* ── Product Grid ─────────────────────────────── */}
      <section className="container-page py-8 md:py-12">
        {sorted.length === 0 ? (
          <div className="py-20 text-center">
            <p className="text-charcoal/80">Nothing here yet — new gifts dropping soon.</p>
            <Link
              to="/shop"
              className="mt-4 inline-block rounded-full bg-charcoal px-5 py-2.5 text-sm text-cream"
            >
              Shop everything
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">
            {sorted.map((p, i) => (
              <ProductCard key={p.slug} product={p} priority={i < 4} aspectClass="aspect-[3/4]" />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
