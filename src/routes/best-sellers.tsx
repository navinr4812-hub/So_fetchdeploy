import { createFileRoute } from "@tanstack/react-router";
import { CollectionPage } from "@/components/CollectionPage";
import { useProducts } from "@/lib/products-store";

export const Route = createFileRoute("/best-sellers")({
  head: () => ({
    meta: [
      { title: "Best Sellers — So Fetch" },
      { name: "description", content: "Our best-selling handmade gifts." },
    ],
  }),
  component: BestSellersPage,
});

function BestSellersPage() {
  const { products, loading } = useProducts();
  const list = products.filter((p) => p.bestSeller);
  return (
    <CollectionPage
      eyebrow="Most loved"
      title="Best Sellers"
      sub="The safe bets. The ones gifters keep coming back for."
      products={list}
      loading={loading}
      showTagFilters={false}
    />
  );
}
