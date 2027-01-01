// App-level domain types that mirror the Supabase schema but use narrower
// runtime shapes (e.g. JSON arrays are typed as string[]).

export interface CollectionRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  banner_image: string | null;
  type: "manual" | "smart";
  featured: boolean;
  display_order: number;
  status: "active" | "draft" | "archived";
  rule_category: string | null;
  rule_tags: string[];
  rule_price_min: number | null;
  rule_price_max: number | null;
  rule_featured: boolean | null;
  created_at: string;
  updated_at: string;
}

export interface CollectionProductRow {
  id: string;
  collection_id: string;
  product_id: string;
  position: number;
  created_at: string;
}

export interface DbProduct {
  id: string;
  slug: string;
  name: string;
  sku: string | null;
  price: number;
  compare_at: number | null;
  description: string | null;
  why_they_love_it: string[];
  perfect_for: string[];
  category: string | null;
  tags: string[];
  occasions: string[];
  stock_quantity: number;
  featured: boolean;
  best_seller: boolean;
  grand_gesture: boolean;
  status: string;
  images: string[];
  hero_image: string | null;
  hero_video_url: string | null;
  created_at: string;
  updated_at: string;
}
