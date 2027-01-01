// Shared by the bag, checkout and server so totals can't drift.
export const FREE_SHIP_THRESHOLD = 1499;
export const SHIPPING_FEE = 79;
export const MAX_QTY = 99;

export function shippingFor(subtotal: number) {
  return subtotal === 0 || subtotal >= FREE_SHIP_THRESHOLD ? 0 : SHIPPING_FEE;
}
