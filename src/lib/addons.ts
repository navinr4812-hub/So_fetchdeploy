// Checkout add-ons. These are NOT real products in the catalogue — they are
// upsells presented in the cart drawer and checkout summary only.

export type AddonId = "fairy-lights" | "gift-wrap" | "handwritten-note";

export interface Addon {
  id: AddonId;
  name: string;
  price: number;
  description: string;
  note?: string;
}

export const ADDONS: Addon[] = [
  {
    id: "fairy-lights",
    name: "Fairy Lights",
    price: 50,
    description: "Warm fairy lights tucked into the wrapping for that magical unboxing.",
  },
  {
    id: "gift-wrap",
    name: "Gift Wrap",
    price: 60,
    description: "Hand-wrapped in cream paper with a satin ribbon.",
  },
  {
    id: "handwritten-note",
    name: "Custom Handwritten Note",
    price: 60,
    description: "A personal message, written by hand on a keepsake card.",
    note: "Add your message at checkout — we'll copy it out by hand.",
  },
];

export const ADDONS_BY_ID: Record<AddonId, Addon> = Object.fromEntries(
  ADDONS.map((a) => [a.id, a]),
) as Record<AddonId, Addon>;
