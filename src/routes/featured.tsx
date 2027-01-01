import { createFileRoute } from "@tanstack/react-router";
import { CollectionPage } from "@/components/CollectionPage";
import { useProducts } from "@/lib/products-store";

export const Route = createFileRoute("/featured")({
  head: () => ({
    meta: [
      { title: "Featured — So Fetch" },
      { name: "description", content: "Handpicked by us — the pieces we're proudest of right now." },
    ],
  }),
  component: FeaturedPage,
});

function FeaturedPage() {
  const { products, loading } = useProducts();
  const list = products.filter((p) => p.featured);
  return (
    <CollectionPage
      eyebrow="Handpicked"
      title="Featured Gifts"
      sub="The pieces we're proudest of right now."
      products={list}
      loading={loading}
    />
  );
}
