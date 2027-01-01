import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import heroImg from "@/assets/hero-bouquet.jpg";
import { ProductCard } from "@/components/ProductCard";
import { HeroCarousel } from "@/components/HeroCarousel";
import { TileMedia } from "@/components/TileMedia";
import { ReviewsMarquee } from "@/components/ReviewsMarquee";

import { getFeaturedHomepageProducts } from "@/lib/storefront.functions";
import { listActiveReviews, type ReviewRow } from "@/lib/reviews.functions";
import { getHeroCarouselContent } from "@/lib/hero-carousel.functions";
import { getCategoryTileImages, type CategoryTileImage } from "@/lib/category-tiles.functions";
import { adaptDbProduct } from "@/lib/product-adapter";
import type { DbProduct } from "@/lib/app-types";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "So Fetch — gifts that say i'm obsessed with you, ok?" },
      {
        name: "description",
        content:
          "handmade crochet bouquets, soft plushies & keepsake keychains — made for the people you love.",
      },
      { property: "og:title", content: "So Fetch — gifts that say i'm obsessed" },
      {
        property: "og:description",
        content:
          "handmade crochet bouquets, soft plushies & keepsake keychains. handmade in india.",
      },
      { property: "og:image", content: heroImg },
    ],
  }),
  loader: async () => {
    const [featuredRes, reviewsRes, heroCarouselRes, categoryTileImages] = await Promise.all([
      getFeaturedHomepageProducts().catch((err) => {
        console.error("Homepage: getFeaturedHomepageProducts failed", err);
        return { products: [] as DbProduct[] };
      }),
      listActiveReviews().catch((err) => {
        console.error("Homepage: listActiveReviews failed", err);
        return { reviews: [] as ReviewRow[] };
      }),
      getHeroCarouselContent().catch((err) => {
        console.error("Homepage: getHeroCarouselContent failed", err);
        return { introImages: [], bestSellerImages: [], birthdayImages: [], reviewImages: [] };
      }),
      getCategoryTileImages().catch((err) => {
        console.error("Homepage: getCategoryTileImages failed", err);
        return {} as Record<string, CategoryTileImage | null>;
      }),
    ]);
    return {
      taggedProducts: featuredRes.products,
      reviews: reviewsRes.reviews,
      heroCarousel: heroCarouselRes,
      categoryTileImages,
    };
  },
  component: Home,
});

const OCCASIONS = [
  { slug: "birthday", label: "Birthday" },
  { slug: "anniversary", label: "Anniversary" },
  { slug: "romantic", label: "Romantic" },
  { slug: "sorry", label: "Sorry" },
  { slug: "thank-you", label: "Thank you" },
  { slug: "grand-gestures", label: "Grand gestures" },
];

const CATEGORIES = [
  { slug: "bouquets", label: "bouquets", to: "/bouquets" },
  { slug: "plushies", label: "plushies", to: "/plushies" },
  { slug: "keychains", label: "keychains", to: "/keychains" },
  { slug: "plushie-bouquets", label: "plushie bouquets", to: "/plushie-bouquets" },
  { slug: "single-flowers", label: "single flowers", to: "/single-flowers" },
  { slug: "best-sellers", label: "best sellers", to: "/best-sellers" },
];

const headingCls = "font-display text-2xl font-bold text-charcoal md:text-3xl";

function Home() {
  const { taggedProducts, reviews, heroCarousel, categoryTileImages } = Route.useLoaderData();

  // Only products tagged featured / best seller / grand gesture in the admin.
  // Phones show 6, wider screens 8; the rest live on /shop.
  const favourites = taggedProducts.map(adaptDbProduct).slice(0, 8);

  return (
    <>
      <HeroCarousel
        introImages={heroCarousel.introImages}
        bestSellerImages={heroCarousel.bestSellerImages}
        birthdayImages={heroCarousel.birthdayImages}
        reviewImages={heroCarousel.reviewImages}
      />

      <section className="container-page pt-6 md:pt-10">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className={headingCls}>our favourites</h2>
          <Link to="/shop" className="flex min-h-11 items-center gap-1 text-sm font-semibold text-hotpink">
            see all <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        {favourites.length === 0 ? (
          <p className="py-8 text-center text-charcoal/70">
            <Link to="/shop" className="underline">Browse all gifts</Link>
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
            {favourites.map((product, i) => (
              <div key={product.slug} className={`min-w-0 ${i >= 6 ? "hidden md:block" : ""}`}>
                <ProductCard product={product} priority={i < 2} calm aspectClass="aspect-square md:aspect-[4/5]" />
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="container-page pt-8 md:pt-12">
        <h2 className={`mb-4 ${headingCls}`}>shop by category</h2>
        <div className="grid grid-cols-3 gap-3 md:grid-cols-6">
          {CATEGORIES.map((c) => {
            const media = categoryTileImages?.[c.slug];
            return (
              <Link key={c.slug} to={c.to} className="group min-w-0 text-center">
                <div className="aspect-square overflow-hidden rounded-2xl border border-charcoal/10 bg-white">
                  {media ? (
                    <TileMedia
                      src={media.url}
                      kind={media.kind}
                      poster={media.poster}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="grid h-full place-items-center font-display text-sm text-hotpink">see all</div>
                  )}
                </div>
                <div className="mt-1.5 text-[13px] font-medium leading-tight text-charcoal group-hover:text-hotpink">
                  {c.label}
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="container-page pt-8 md:pt-12">
        <h2 className={`mb-4 ${headingCls}`}>shop by occasion</h2>
        <div className="grid grid-cols-2 gap-2.5 md:grid-cols-6">
          {OCCASIONS.map((o) => (
            <Link
              key={o.slug}
              to="/occasion/$slug"
              params={{ slug: o.slug }}
              className={`flex min-h-12 items-center justify-between gap-2 rounded-xl border px-3.5 text-sm font-semibold ${
                o.slug === "grand-gestures"
                  ? "border-charcoal bg-charcoal text-cream"
                  : "border-charcoal/15 bg-white text-charcoal hover:border-hotpink"
              }`}
            >
              {o.label}
              <ArrowRight className="h-4 w-4 shrink-0 text-hotpink" />
            </Link>
          ))}
        </div>
      </section>

      <ReviewsMarquee reviews={reviews} />

      <section className="container-page py-8 md:py-12">
        <div className="rounded-2xl border border-charcoal/10 bg-white p-6 text-center md:p-10">
          <h2 className="mx-auto max-w-[24ch] font-display text-2xl font-bold text-charcoal md:text-3xl">
            handmade, made to order.
          </h2>
          <p className="mx-auto mt-2 max-w-[48ch] text-sm text-charcoal/70">
            crochet gifts stitched for your order. add a free printed gift note at checkout.
          </p>
          <Link
            to="/about"
            className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-charcoal px-6 text-sm font-medium text-cream"
          >
            our story <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </>
  );
}
