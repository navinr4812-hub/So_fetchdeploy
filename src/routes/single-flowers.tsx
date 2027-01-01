import { createFileRoute } from "@tanstack/react-router";
import { CollectionPage } from "@/components/CollectionPage";
import { useProducts } from "@/lib/products-store";

export const Route = createFileRoute("/single-flowers")({
  head: () => ({
    meta: [
      { title: "Single Flowers — So Fetch" },
      { name: "description", content: "One perfect crochet flower — simple, lasting, and never wilts." },
    ],
  }),
  component: SingleFlowersPage,
});

function SingleFlowersPage() {
  const { products, loading } = useProducts();
  const list = products.filter((p) => String(p.category) === "single-flowers");
  return (
    <CollectionPage
      eyebrow="Collection"
      title="Single Flowers"
      sub="One flower, made to last. Simple and straight to the point."
      products={list}
      loading={loading}
    />
  );
}
