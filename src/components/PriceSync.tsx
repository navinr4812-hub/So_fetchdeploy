import { useEffect } from "react";
import { useCart } from "@/lib/cart";
import { useProducts } from "@/lib/products-store";

// Saved bags keep old prices; refresh them to what the server will charge.
export function PriceSync() {
  const { lines, syncPrices } = useCart();
  const { bySlug, ensureLoaded } = useProducts();
  useEffect(() => ensureLoaded(), [ensureLoaded]);
  useEffect(() => syncPrices(bySlug), [bySlug, lines, syncPrices]);
  return null;
}
