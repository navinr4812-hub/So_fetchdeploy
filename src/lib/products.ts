import bouquetBlush from "@/assets/product-bouquet-blush.jpg";
import bouquetSunflower from "@/assets/product-bouquet-sunflower.jpg";
import plushieBear from "@/assets/product-plushie-bear.jpg";
import keychainBunny from "@/assets/product-keychain-bunny.jpg";
import singleTulip from "@/assets/product-single-tulip.jpg";
import daisy from "@/assets/product-daisy.jpg";
import plushieOctopus from "@/assets/product-plushie-octopus.jpg";

export type Occasion =
  | "birthday"
  | "anniversary"
  | "just-because"
  | "romantic"
  | "sorry"
  | "thank-you"
  | "grand-gestures";

export type Category = "bouquets" | "plushies" | "plushie-bouquets" | "single-flowers" | "keychains";

export interface Product {
  slug: string;
  name: string;
  tagline: string;
  price: number;
  compareAt?: number;
  image: string;
  images?: string[];
  /** Explicitly admin-tagged "hero" video — autoplays on the product page
   * and on listing/category cards. Distinct from `images`, which may also
   * contain video URLs the person just uploaded but hasn't designated. */
  heroVideoUrl?: string | null;
  category: Category;
  occasions: Occasion[];
  bestSeller?: boolean;
  featured?: boolean;
  grandGesture?: boolean;
  rating: number;
  reviews: number;
  whyTheyLoveIt: string[];
  perfectFor: string[];
  handmadeDetails: string[];
  description: string;
}

export const products: Product[] = [
  {
    slug: "blush-rose-keepsake",
    name: "Blush Rose Keepsake",
    tagline: "A single rose that never wilts.",
    price: 1299,
    compareAt: 1599,
    image: bouquetBlush,
    category: "bouquets",
    occasions: ["anniversary", "romantic", "just-because", "birthday"],
    bestSeller: true,
    rating: 4.9,
    reviews: 412,
    whyTheyLoveIt: [
      "Looks like the rose you'd pick — except it stays forever.",
      "Sits softly on a bedside table or desk, no vase needed.",
      "Add a free printed gift note at checkout.",
    ],
    perfectFor: ["Anniversary", "Just because", "Long-distance gifting"],
    handmadeDetails: [
      "100% cotton yarn, hand-stitched in India",
      "Approx. 22cm tall, lightweight stem",
      "Made to order in 2–3 working days",
    ],
    description:
      "A timeless single rose, crocheted by hand. Soft blush petals, a creamy ivory centre, and a slim wire stem wrapped in green. Made to last — and made to mean something.",
  },
  {
    slug: "sunshine-sunflower-pair",
    name: "Sunshine Sunflower Pair",
    tagline: "A little bit of sun, always.",
    price: 1499,
    image: bouquetSunflower,
    category: "bouquets",
    occasions: ["birthday", "sorry", "thank-you", "just-because"],
    bestSeller: true,
    rating: 4.9,
    reviews: 287,
    whyTheyLoveIt: [
      "Bright, cheerful, and almost impossible not to smile at.",
      "Pairs beautifully on a study desk or window sill.",
      "A cheerful gift for a hard week or a happy day.",
    ],
    perfectFor: ["Birthday", "Congratulations", "Cheering someone up"],
    handmadeDetails: [
      "Premium cotton yarn, hand-finished detail",
      "Two sunflowers + sage leaves",
      "Wrapped in oat-coloured kraft paper",
    ],
    description:
      "Two crochet sunflowers tied together with sage leaves. Warm, sunny, and the kind of gift that lights up a room without trying.",
  },
  {
    slug: "honey-bear-plushie",
    name: "Honey the Bear",
    tagline: "Soft. Squishy. Permanent hug.",
    price: 1199,
    image: plushieBear,
    category: "plushies",
    occasions: ["birthday", "just-because", "anniversary", "romantic"],
    bestSeller: true,
    rating: 5.0,
    reviews: 521,
    whyTheyLoveIt: [
      "The kind of soft you can't put down.",
      "Sits on a bed or shelf as a daily reminder that you thought of them.",
      "Hypoallergenic stuffing, safe for sensitive skin.",
    ],
    perfectFor: ["Birthday", "Just because", "Long-distance"],
    handmadeDetails: [
      "Hand-stitched, approx. 18cm tall",
      "Soft cotton yarn, hypoallergenic fibre fill",
      "Comes in a cream gift box",
    ],
    description:
      "Honey is a small, warm-beige crochet bear with a quiet smile and a slightly heavy bottom — so he sits up on his own. Designed to live on a desk for years.",
  },
  {
    slug: "bunny-keychain",
    name: "Pocket Bunny Keychain",
    tagline: "A tiny gift that goes everywhere.",
    price: 899,
    image: keychainBunny,
    category: "keychains",
    occasions: ["just-because", "thank-you", "birthday"],
    rating: 4.8,
    reviews: 198,
    whyTheyLoveIt: [
      "Clips onto a bag or keys — easy to see every day.",
      "Small enough to slip into a card or letter.",
      "Sturdy gold-tone clasp, won't tarnish easily.",
    ],
    perfectFor: ["Add-ons", "Thank you", "Small surprise"],
    handmadeDetails: [
      "Approx. 8cm tall, ~25g",
      "Gold-tone keyring clasp",
      "Cream gift pouch included",
    ],
    description:
      "A miniature crochet bunny on a sturdy clasp. The kind of small, thoughtful thing they can keep on a bag for years.",
  },
  {
    slug: "single-tulip",
    name: "Single Blush Tulip",
    tagline: "One flower. All the meaning.",
    price: 599,
    image: singleTulip,
    category: "single-flowers",
    occasions: ["just-because", "thank-you"],
    rating: 4.9,
    reviews: 142,
    whyTheyLoveIt: [
      "Slips into any card or note as a perfect add-on.",
      "Costs less than a bunch of real flowers — and lasts forever.",
      "A small gesture that doesn't feel small.",
    ],
    perfectFor: ["Add-on gift", "Just because", "Thank you"],
    handmadeDetails: [
      "Approx. 18cm tall on a soft green stem",
      "Cotton yarn, hand-shaped petals",
      "Wrapped in tissue, ready to gift",
    ],
    description:
      "A single crochet tulip on a slim green stem. Lovely on its own, or tucked into any bouquet or plushie order as a little extra.",
  },
  {
    slug: "daisy-meadow-bouquet",
    name: "Daisy Meadow Bouquet",
    tagline: "A full bouquet you'll never have to throw away.",
    price: 2499,
    compareAt: 2899,
    image: daisy,
    category: "bouquets",
    occasions: ["birthday", "anniversary", "romantic", "sorry"],
    bestSeller: true,
    rating: 4.9,
    reviews: 356,
    whyTheyLoveIt: [
      "Looks like a real flower-shop bouquet — without the 4-day countdown.",
      "Bigger and bolder than our single bouquets.",
      "The kind of gift that takes over a room.",
    ],
    perfectFor: ["Big birthdays", "Anniversaries", "Apology gifts"],
    handmadeDetails: [
      "12+ hand-crocheted daisies in mixed pastels",
      "Wrapped in oat kraft paper with twine",
      "Approx. 30cm tall",
    ],
    description:
      "A generous meadow of crochet daisies in soft pinks, ivories, and warm yellows. Wrapped in kraft paper and tied with twine — exactly how you'd buy real flowers, only better.",
  },
  {
    slug: "octopus-plushie",
    name: "Reversible Mood Octopus",
    tagline: "Happy side. Grumpy side. Always loved.",
    price: 1399,
    image: plushieOctopus,
    category: "plushies",
    occasions: ["just-because", "birthday", "thank-you"],
    rating: 4.9,
    reviews: 612,
    whyTheyLoveIt: [
      "Flips between a happy face and a grumpy one.",
      "A soft way to say 'I'm here either way'.",
      "Surprisingly squishable; instant comfort object.",
    ],
    perfectFor: ["Just because", "After a rough week", "Long-distance"],
    handmadeDetails: [
      "Reversible inside-out design",
      "Approx. 15cm across, hand-stitched",
      "Soft pink + blush colourway",
    ],
    description:
      "The mood octopus everyone asks for. Flip it inside-out to switch between happy and grumpy. A small, soft language for the people you love.",
  },
];

export const productBySlug = (slug: string) => products.find((p) => p.slug === slug);

export const bestSellers = () => products.filter((p) => p.bestSeller);

export const byCategory = (cat: Category) => products.filter((p) => p.category === cat);

export const byOccasion = (occ: Occasion) =>
  products.filter((p) => p.occasions.includes(occ));

// Sorted alphabetically by label — this order is the single source of
// truth for every place occasions are listed (admin selector, occasion
// pages), so keep it sorted here rather than re-sorting per-usage.
export const OCCASIONS: { slug: Occasion; label: string; blurb: string }[] = [
  { slug: "anniversary", label: "Anniversary Gifts", blurb: "For the years that matter." },
  { slug: "birthday", label: "Birthday Gifts", blurb: "Make their day, kept forever." },
  { slug: "grand-gestures", label: "Grand Gestures", blurb: "Go all out. They deserve it." },
  { slug: "just-because", label: "Just Because", blurb: "No reason needed." },
  { slug: "romantic", label: "Romantic Gifts", blurb: "For someone you love." },
  { slug: "sorry", label: "Sorry", blurb: "A gentle way to apologise." },
  { slug: "thank-you", label: "Thank You", blurb: "Small words, real gestures." },
];

export const formatINR = (n: number) =>
  "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 0 });

// Single source of truth for "shop by budget" — used by the header dropdown
// and by /shop's price filter, so they can never drift apart.
export const BUDGETS: { label: string; min?: number; max?: number }[] = [
  { label: "under ₹300", max: 300 },
  { label: "₹300 – ₹600", min: 300, max: 600 },
  { label: "₹600 – ₹1,000", min: 600, max: 1000 },
  { label: "₹1,000+", min: 1000 },
];
