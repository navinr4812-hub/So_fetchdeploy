import { createFileRoute } from "@tanstack/react-router";
import { CollectionPage } from "@/components/CollectionPage";
import { useProducts } from "@/lib/products-store";

export const Route = createFileRoute("/bouquets")({
  head: () => ({
    meta: [
      { title: "Crochet Bouquets — So Fetch" },
      { name: "description", content: "Handmade crochet bouquets that never wilt. The perfect gift for birthdays, anniversaries and just because." },
    ],
  }),
  component: BouquetsPage,
});

function BouquetsPage() {
  const { products, loading } = useProducts();
  const list = products.filter((p) => String(p.category) === "bouquets");
  return (
    <CollectionPage
      eyebrow="Collection"
      title="Bouquets"
      sub="Flowers that never wilt. Made to last as long as the moment did."
      products={list}
      loading={loading}
    />
  );
}
