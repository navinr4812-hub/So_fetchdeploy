import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { useMemo } from "react";
import { CollectionPage } from "@/components/CollectionPage";
import { useProducts } from "@/lib/products-store";
import { BUDGETS } from "@/lib/products";

const searchParamsSchema = z.object({
  minPrice: z.coerce.number().optional(),
  maxPrice: z.coerce.number().optional(),
});

export const Route = createFileRoute("/shop")({
  validateSearch: (search) => searchParamsSchema.parse(search),
  head: () => ({
    meta: [
      { title: "Shop All Gifts — So Fetch" },
      {
        name: "description",
        content:
          "Browse every handmade gift from So Fetch — crochet bouquets, plushies, single flowers and keychains.",
      },
    ],
  }),
  component: ShopPage,
});

function ShopPage() {
  const { minPrice, maxPrice } = Route.useSearch();
  const { products, loading } = useProducts();

  const filtered = useMemo(() => {
    if (minPrice == null && maxPrice == null) return products;
    return products.filter((p) => {
      if (minPrice != null && p.price < minPrice) return false;
      if (maxPrice != null && p.price >= maxPrice) return false;
      return true;
    });
  }, [products, minPrice, maxPrice]);

  const tierIdx = BUDGETS.findIndex((b) => b.min === minPrice && b.max === maxPrice);
  const tier = BUDGETS[tierIdx];
  const custom = !tier && (minPrice != null || maxPrice != null);
  const navigate = Route.useNavigate();

  // The price filter lives in the URL, so header "shop by budget" links and the
  // on-page select always agree.
  const setBudget = (index: number) => {
    const b = BUDGETS[index];
    navigate({ search: { minPrice: b?.min, maxPrice: b?.max }, replace: true, resetScroll: false });
  };

  return (
    <CollectionPage
      eyebrow={tier ? "Shop by Budget" : "Shop"}
      title={tier ? `Gifts ${tier.label}` : "All Gifts"}
      sub={tier ? `handmade gifts, ${tier.label}.` : "every handmade keepsake in one place."}
      products={custom ? filtered : products}
      budgetIdx={custom ? -2 : tierIdx}
      onBudgetChange={setBudget}
      loading={loading}
    />
  );
}
