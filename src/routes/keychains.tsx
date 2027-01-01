import { createFileRoute } from "@tanstack/react-router";
import { CollectionPage } from "@/components/CollectionPage";
import { useProducts } from "@/lib/products-store";

export const Route = createFileRoute("/keychains")({
  head: () => ({
    meta: [
      { title: "Crochet Keychains — So Fetch" },
      { name: "description", content: "Tiny, hand-stitched keychains that go everywhere with them. New designs dropping soon." },
      { property: "og:title", content: "Crochet Keychains — So Fetch" },
      { property: "og:description", content: "Tiny, hand-stitched keychains that go everywhere with them." },
    ],
  }),
  component: KeychainsPage,
});

function KeychainsPage() {
  const { products, loading } = useProducts();
  const list = products.filter((p) => String(p.category) === "keychains");
  return (
    <CollectionPage
      eyebrow="Collection"
      title="Keychains"
      sub="Pocket-sized, hand-stitched, and made to go everywhere they do."
      products={list}
      loading={loading}
    />
  );
}
