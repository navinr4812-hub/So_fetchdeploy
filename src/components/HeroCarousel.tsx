import { useRef, useState, type ReactNode, type TouchEvent as ReactTouchEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { TileMedia } from "@/components/TileMedia";
import type { HeroImage } from "@/lib/hero-carousel.functions";

type Props = {
  introImages: HeroImage[];
  bestSellerImages: HeroImage[];
  birthdayImages: HeroImage[];
  reviewImages: HeroImage[];
};

const SWIPE_THRESHOLD = 45;
const buttonCls =
  "inline-flex min-h-12 items-center gap-2 rounded-full bg-hotpink px-7 text-base font-bold text-white";

/** Photo on top on phones, beside the words on desktop. */
function Slide({
  image,
  title,
  text,
  action,
  first,
}: {
  image?: HeroImage;
  title: ReactNode;
  text: string;
  action: ReactNode;
  first?: boolean;
}) {
  const Heading = first ? "h1" : "h2";
  return (
    <div className={`flex h-full flex-col bg-white ${image ? "md:flex-row-reverse" : ""}`}>
      {image && (
        <div className="h-40 shrink-0 bg-cream sm:h-56 md:h-auto md:min-h-[380px] md:w-1/2">
          <TileMedia
            src={image.url}
            kind={image.kind}
            poster={image.poster}
            alt={image.alt}
            loading={first ? "eager" : "lazy"}
            className="h-full w-full object-cover md:max-h-[420px]"
          />
        </div>
      )}
      <div className="flex flex-1 flex-col items-start justify-center px-5 pb-11 pt-4 md:px-12 md:py-12">
        <Heading className="font-display text-[28px] font-bold leading-[1.1] text-charcoal md:text-5xl">
          {title}
        </Heading>
        <p className="mt-2 max-w-[42ch] text-sm text-charcoal/75 md:text-base">{text}</p>
        <div className="mt-3 md:mt-6">{action}</div>
      </div>
    </div>
  );
}

export function HeroCarousel({ introImages, bestSellerImages, birthdayImages, reviewImages }: Props) {
  const [index, setIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);
  const arrow = <ArrowRight className="h-4 w-4" />;

  const slides = [
    <Slide
      first
      image={introImages[0]}
      title={<>gifts that say <span className="text-hotpink">i'm obsessed</span> with you</>}
      text="handmade crochet bouquets, plushies & keychains. free shipping in India on orders of ₹1,499 or more."
      action={<Link to="/shop" className={buttonCls}>shop gifts {arrow}</Link>}
    />,
    <Slide
      image={bestSellerImages[0]}
      title="our best sellers"
      text="bouquets, plushies & keychains from our best-seller picks."
      action={<Link to="/best-sellers" className={buttonCls}>shop best sellers {arrow}</Link>}
    />,
    <Slide
      image={birthdayImages[0]}
      title="make their birthday feel big"
      text="handmade birthday gifts, made to order."
      action={
        <Link to="/occasion/$slug" params={{ slug: "birthday" }} className={buttonCls}>
          shop birthday gifts {arrow}
        </Link>
      }
    />,
    // Only when there are photos to scroll to.
    ...(reviewImages.length > 0
      ? [
          <Slide
            image={reviewImages[0]}
            title="gifting moments"
            text="see our photo wall."
            action={
              <button
                type="button"
                className={buttonCls}
                onClick={() => document.getElementById("reviews")?.scrollIntoView({ behavior: "smooth" })}
              >
                see the photos {arrow}
              </button>
            }
          />,
        ]
      : []),
  ];
  const count = slides.length;

  // No autoplay: the offer and shop button stay put until the visitor swipes.
  const go = (next: number) => setIndex((next + count) % count);

  function onTouchEnd(e: ReactTouchEvent) {
    if (touchStartX.current == null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) > SWIPE_THRESHOLD) go(index + (dx < 0 ? 1 : -1));
  }

  return (
    <section className="container-page pt-3" aria-roledescription="carousel" aria-label="Highlights">
      <div
        className="relative touch-pan-y overflow-hidden rounded-3xl border border-charcoal/10 bg-white"
        onTouchStart={(e) => (touchStartX.current = e.touches[0].clientX)}
        onTouchEnd={onTouchEnd}
      >
        <div
          className="flex transition-transform duration-500 ease-out motion-reduce:transition-none"
          style={{ transform: `translateX(-${index * 100}%)` }}
        >
          {slides.map((slide, i) => (
            // Off-screen slides can't be tabbed to or read out.
            <div key={i} className="w-full shrink-0" inert={i !== index}>
              {slide}
            </div>
          ))}
        </div>

        <div className="absolute bottom-1 left-1/2 flex -translate-x-1/2 md:left-12 md:translate-x-0 md:bottom-3">
          {slides.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Go to slide ${i + 1}`}
              aria-current={i === index}
              onClick={() => go(i)}
              className="grid h-9 min-w-8 place-items-center px-1"
            >
              <span className={`h-2 rounded-full ${i === index ? "w-6 bg-hotpink" : "w-2 bg-charcoal/20"}`} />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
