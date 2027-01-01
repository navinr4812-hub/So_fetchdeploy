import { createFileRoute, notFound } from "@tanstack/react-router";
import { CollectionPage } from "@/components/CollectionPage";
import { useProducts } from "@/lib/products-store";
import { OCCASIONS } from "@/lib/products";

export const Route = createFileRoute("/occasion/$slug")({
  head: ({ params }) => {
    const o = OCCASIONS.find((x) => x.slug === params.slug);
    const title = o ? `${o.label} — So Fetch` : "Occasion Gifts — So Fetch";
    return {
      meta: [
        { title },
        { name: "description", content: o?.blurb ?? "Handmade gifts for every occasion." },
        { property: "og:title", content: title },
      ],
    };
  },
  loader: ({ params }) => {
    const o = OCCASIONS.find((x) => x.slug === params.slug);
    if (!o) throw notFound();
    return { occasion: o };
  },
  component: OccasionPage,
});

function OccasionPage() {
  const { occasion } = Route.useLoaderData() as { occasion: (typeof OCCASIONS)[number] };
  const { products, loading } = useProducts();
  const list = products.filter((p) => (p.occasions ?? []).includes(occasion.slug));
  return (
    <CollectionPage
      key={occasion.slug}
      eyebrow="Shop by Occasion"
      title={occasion.label}
      sub={occasion.blurb}
      products={list}
      loading={loading}
      showTagFilters={false}
    />
  );
}
