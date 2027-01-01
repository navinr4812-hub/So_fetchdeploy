import { createFileRoute } from "@tanstack/react-router";
import { CollectionPage } from "@/components/CollectionPage";
import { useProducts } from "@/lib/products-store";

export const Route = createFileRoute("/plushies")({
  head: () => ({
    meta: [
      { title: "Crochet Plushies — So Fetch" },
      { name: "description", content: "Soft, hand-stitched plushies — designed to be loved for years." },
    ],
  }),
  component: PlushiesPage,
});

function PlushiesPage() {
  const { products, loading } = useProducts();
  const list = products.filter((p) => String(p.category) === "plushies");
  return (
    <CollectionPage
      eyebrow="Collection"
      title="Plushies"
      sub="Hand-stitched and very cute."
      products={list}
      loading={loading}
    />
  );
}
