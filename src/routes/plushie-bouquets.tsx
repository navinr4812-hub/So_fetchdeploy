import { createFileRoute } from "@tanstack/react-router";
import { CollectionPage } from "@/components/CollectionPage";
import { useProducts } from "@/lib/products-store";

export const Route = createFileRoute("/plushie-bouquets")({
  head: () => ({
    meta: [
      { title: "Plushie Bouquets — So Fetch" },
      { name: "description", content: "Soft, huggable plushies tied together like a bouquet. New designs dropping soon." },
      { property: "og:title", content: "Plushie Bouquets — So Fetch" },
      { property: "og:description", content: "Soft, huggable plushies tied together like a bouquet." },
    ],
  }),
  component: PlushieBouquetsPage,
});

function PlushieBouquetsPage() {
  const { products, loading } = useProducts();
  const list = products.filter((p) => String(p.category) === "plushie-bouquets");
  return (
    <CollectionPage
      eyebrow="Collection"
      title="Plushie Bouquets"
      sub="The cuddle of a plushie, arranged like a bouquet. New designs dropping soon."
      products={list}
      loading={loading}
    />
  );
}
