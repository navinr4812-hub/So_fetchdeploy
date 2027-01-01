import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { Check, Gift, Heart, MessageCircle, PackageCheck, Scissors, ShieldCheck, Sparkles, Truck, type LucideIcon } from "lucide-react";
import { useRef, useState } from "react";
import { useCartActions } from "@/lib/cart";
import { formatINR, type Product } from "@/lib/products";
import { getStorefrontProductBySlug } from "@/lib/storefront.functions";
import { adaptDbProduct } from "@/lib/product-adapter";
import { ProductCard } from "@/components/ProductCard";
import { PincodeChecker } from "@/components/PincodeChecker";
import { whatsappLink } from "@/lib/contact";
import { splitMedia } from "@/lib/media";



type LoaderData = { product: Product; related: Product[] };

export const Route = createFileRoute("/product/$slug")({
  head: ({ loaderData }: { loaderData?: LoaderData }) => {
    const p = loaderData?.product;
    if (!p) return { meta: [{ title: "Gift — So Fetch" }] };
    return {
      meta: [
        { title: `${p.name} — So Fetch` },
        { name: "description", content: p.tagline || p.description },
        { property: "og:title", content: `${p.name} — So Fetch` },
        { property: "og:description", content: p.tagline || p.description },
        ...(p.image ? [{ property: "og:image", content: p.image }] : []),
        { name: "twitter:card", content: "summary_large_image" },
        ...(p.image ? [{ name: "twitter:image", content: p.image }] : []),
      ],
    };
  },
  loader: async ({ params }) => {
    const res = await getStorefrontProductBySlug({ data: { slug: params.slug } });
    if (!res.product) throw notFound();
    return { product: adaptDbProduct(res.product), related: res.related.map(adaptDbProduct) };
  },
  component: ProductPage,
  notFoundComponent: () => (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="text-center">
        <h1 className="font-display text-4xl text-charcoal">Gift not found</h1>
        <Link to="/shop" className="mt-4 inline-block text-sm underline">
          Browse all gifts →
        </Link>
      </div>
    </div>
  ),
});

function ProductPage() {
  const { product: p, related } = Route.useLoaderData() as LoaderData;
  const { add, buyNow: buyNowInBag } = useCartActions();
  const navigate = useNavigate();
  const [qty, setQty] = useState(1);
  const isGrandGesture = !!p.grandGesture || (p.occasions ?? []).includes("grand-gestures");

  const allMedia = p.images && p.images.length > 0 ? p.images : p.image ? [p.image] : [];
  const { videos, images: imgGallery } = splitMedia(allMedia);
  // Prefer the admin-tagged hero video; fall back to the first detected
  // video so older products (saved before hero-video tagging existed)
  // still get a front display.
  const heroVideo = (p.heroVideoUrl && videos.includes(p.heroVideoUrl) ? p.heroVideoUrl : videos[0]) ?? null;
  const gallery = imgGallery.length > 0 ? imgGallery : p.image && !heroVideo ? [p.image] : imgGallery;
  const [activeImg, setActiveImg] = useState(gallery[0] ?? "");
  const [showVideo, setShowVideo] = useState(Boolean(heroVideo));
  const touchStartX = useRef<number | null>(null);

  const swipeTo = (dir: 1 | -1) => {
    if (gallery.length === 0) return;
    if (showVideo) {
      setShowVideo(false);
      setActiveImg(gallery[dir === 1 ? 0 : gallery.length - 1]);
      return;
    }
    const idx = gallery.indexOf(activeImg);
    const next = idx + dir;
    if (next < 0) {
      if (heroVideo) setShowVideo(true);
      else setActiveImg(gallery[gallery.length - 1]);
    } else if (next >= gallery.length) {
      if (heroVideo) setShowVideo(true);
      else setActiveImg(gallery[0]);
    } else {
      setActiveImg(gallery[next]);
    }
  };

  const onTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current == null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) > 40) swipeTo(dx < 0 ? 1 : -1);
  };


  const buyNow = () => {
    buyNowInBag({ slug: p.slug, name: p.name, price: p.price, image: p.image }, qty);
    navigate({ to: "/checkout" });
  };

  return (
    <>
      <section className="container-page py-6 md:py-10">
        <nav className="text-xs text-charcoal/70 mb-4">
          <Link to="/shop" className="hover:text-hotpink">Shop</Link> <span className="px-1">/</span>
          <span className="text-charcoal/80">{p.name}</span>
        </nav>

        <div className="grid gap-8 md:grid-cols-2 md:gap-12">
          {/* Media gallery — video front display, then images */}
          <div>
            <div
              className="relative rounded-3xl overflow-hidden bg-blush/40 touch-pan-y select-none"
              onTouchStart={onTouchStart}
              onTouchEnd={onTouchEnd}
            >
              {showVideo && heroVideo ? (
                <video
                  key={heroVideo}
                  src={heroVideo}
                  poster={gallery[0] ?? undefined}
                  className="aspect-square md:aspect-[4/5] w-full object-contain"
                  controls
                  autoPlay
                  muted
                  loop
                  playsInline
                  preload="auto"
                />
              ) : activeImg ? (
                <img
                  src={activeImg}
                  alt={p.name}
                  width={800}
                  height={1000}
                  className="aspect-square md:aspect-[4/5] w-full object-contain"
                />
              ) : (
                <div className="grid aspect-square md:aspect-[4/5] w-full place-items-center text-sm text-charcoal/70">
                  🌸 Image coming soon
                </div>
              )}
              {heroVideo && (
                <span className="absolute left-3 top-3 rounded-full bg-white/90 backdrop-blur-sm px-2.5 py-1 text-[11px] font-semibold tracking-wide text-hotpink shadow-sm">
                  ▶ watch it move
                </span>
              )}
            </div>
            {(heroVideo || gallery.length > 1) && (
              <div className="mt-3 grid grid-cols-5 gap-2">
                {heroVideo && (
                  <button
                    onClick={() => setShowVideo(true)}
                    className={`relative overflow-hidden rounded-xl bg-charcoal/90 text-cream ${
                      showVideo ? "ring-2 ring-hotpink" : ""
                    }`}
                    aria-label="Play product video"
                  >
                    <div className="grid aspect-square w-full place-items-center text-lg">▶</div>
                  </button>
                )}
                {gallery.map((src, i) => (
                  <button
                    key={src + i}
                    aria-label={`Show photo ${i + 1}`}
                    onClick={() => {
                      setShowVideo(false);
                      setActiveImg(src);
                    }}
                    className={`overflow-hidden rounded-xl bg-blush/40 ${
                      !showVideo && activeImg === src ? "ring-2 ring-hotpink" : ""
                    }`}
                  >
                    <img src={src} alt={`${p.name} ${i + 1}`} className="aspect-square w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>


          {/* Buy box — everything above the fold */}
          <div className="md:sticky md:top-24 md:self-start">
            <div className="flex flex-wrap items-center gap-2">
              {p.bestSeller && (
                <div className="inline-flex items-center gap-1 rounded-full bg-white/90 backdrop-blur-sm px-2.5 py-1 text-[11px] font-semibold tracking-wide text-hotpink shadow-sm">
                  ♡ best seller
                </div>
              )}
              {isGrandGesture && (
                <div className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#fff8e6] to-[#fbe6ad] px-2.5 py-1 text-[11px] font-semibold text-[#9a7215] shadow-sm">
                  ✧ grand gesture
                </div>
              )}
            </div>
            <h1 className="mt-3 font-display text-3xl md:text-4xl font-bold text-charcoal">{p.name}</h1>
            {p.tagline && <p className="mt-1 text-sm leading-relaxed text-charcoal/75">{p.tagline}</p>}

            <div className="mt-5 flex items-baseline gap-3">
              <span className="font-display text-2xl font-semibold text-charcoal">{formatINR(p.price)}</span>
              {p.compareAt && (
                <>
                  <span className="text-base text-charcoal/70 line-through">
                    {formatINR(p.compareAt)}
                  </span>
                  <span className="rounded-full bg-blush px-2 py-0.5 text-[11px] font-medium text-hotpink">
                    save {formatINR(p.compareAt - p.price)}
                  </span>
                </>
              )}
            </div>
            <span className="mt-1.5 block w-10 h-[1.5px] bg-hotpink/40 rounded-full" />
            <div className="mt-2 text-xs text-charcoal/70">inclusive of all taxes</div>

            {/* Qty */}
            <div className="mt-6 flex items-center gap-4">
              <div className="inline-flex items-center rounded-full border border-hotpink/30 bg-white">
                <button onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Decrease quantity" className="h-11 w-11 text-hotpink">−</button>
                <span className="w-8 text-center text-sm text-charcoal">{qty}</span>
                <button onClick={() => setQty((q) => q + 1)} aria-label="Increase quantity" className="h-11 w-11 text-hotpink">+</button>
              </div>
              <span className="text-xs text-charcoal/70">made to order · ships in 2–3 working days</span>
            </div>

            {/* CTAs */}
            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              <button
                onClick={() => add({ slug: p.slug, name: p.name, price: p.price, image: p.image }, qty)}
                className="rounded-full border-2 border-hotpink py-3.5 text-sm font-semibold text-hotpink hover:bg-blush transition"
              >
                Add to bag
              </button>
              <button
                onClick={buyNow}
                className="rounded-full bg-hotpink py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-hotpink/90 hover:shadow-md transition"
              >
                Buy Now
              </button>
            </div>

            {/* Pincode delivery estimator — checked first since it now
                auto-fills from the session, so most visitors see a date
                without typing anything. */}
            <div className="mt-4">
              <PincodeChecker />
            </div>

            {/* Need this earlier? — direct WhatsApp with prefilled message.
                Comes after the estimate: this is the escalation path for
                when the standard window above isn't fast enough. */}
            <a
              href={whatsappLink(
                `Hi So Fetch! I'd like to know if you can deliver "${p.name}" sooner than the estimated date.\n\nProduct: ${typeof window !== "undefined" ? window.location.href : `https://sofetch.in/product/${p.slug}`}\nNeeded by: (please mention a date)`,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 flex items-center justify-center gap-2 rounded-full border border-charcoal/15 bg-white py-3 text-sm font-medium text-charcoal hover:bg-blush/40"
            >
              <MessageCircle className="h-4 w-4 text-hotpink" /> Need this earlier? Chat on WhatsApp
            </a>

            {/* Trust strip */}
            <ul className="mt-6 grid grid-cols-2 gap-3 text-xs text-charcoal/70">
              <li className="flex items-center gap-2"><Truck className="h-4 w-4 text-hotpink" /> Free shipping ₹1,499+</li>
              <li className="flex items-center gap-2"><PackageCheck className="h-4 w-4 text-hotpink" /> Ships from Ahilyanagar</li>
              <li className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-hotpink" /> Made fresh to order</li>
              <li className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-hotpink" />
                <Link to="/returns" className="underline underline-offset-2">Return policy</Link>
              </li>
            </ul>
          </div>
        </div>


        {/* Below the fold */}
        <div className="mt-14 grid gap-4 sm:gap-5 md:grid-cols-2">
          {p.whyTheyLoveIt.length > 0 && (
            <Block title="Why they'll love it" Icon={Heart} tint="bg-blush/50">
              <ul className="space-y-2.5">
                {p.whyTheyLoveIt.map((t: string) => (
                  <li key={t} className="flex gap-2.5 text-charcoal/80">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-hotpink" /> <span>{t}</span>
                  </li>
                ))}
              </ul>
            </Block>
          )}
          {p.perfectFor.length > 0 && (
            <Block title="Perfect for" Icon={Gift} tint="bg-peach/50">
              <div className="flex flex-wrap gap-2">
                {p.perfectFor.map((t: string) => (
                  <span key={t} className="rounded-full bg-white/70 px-3 py-1.5 text-xs text-charcoal">
                    {t}
                  </span>
                ))}
              </div>
            </Block>
          )}
          {p.handmadeDetails.length > 0 && (
            <Block title="Handmade details" Icon={Scissors} tint="bg-lilac/50">
              <ul className="space-y-2 text-sm text-charcoal/80">
                {p.handmadeDetails.map((t: string) => (
                  <li key={t}>· {t}</li>
                ))}
              </ul>
            </Block>
          )}
          <Block title="Shipping & returns" Icon={Sparkles} tint="bg-mint/50" className="md:col-span-2">
            <div className="grid gap-4 md:grid-cols-3 text-sm text-charcoal/80">
              <div><div className="font-medium text-charcoal">Made-to-order</div>Ships in 2–3 working days.</div>
              <div><div className="font-medium text-charcoal">Across India</div>Free on orders of ₹1,499 or more. ₹79 below that.</div>
              <div>
                <Link to="/returns" className="font-medium text-charcoal underline underline-offset-2">Return policy</Link>
              </div>
            </div>
          </Block>

        </div>
      </section>

      {/* Related */}
      {related.length > 0 && (
        <section className="container-page py-8 md:py-12">
          <div className="mb-6 text-center">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/70 px-3 py-1 text-[11px] uppercase tracking-wider text-hotpink">
              ✿ pairs well together
            </div>
            <h2 className="mt-3 font-display text-3xl md:text-4xl font-bold text-charcoal">
              you might also <span className="font-script italic text-hotpink text-4xl md:text-5xl">love</span>
            </h2>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 md:grid-cols-4">
            {related.map((r) => (
              <ProductCard key={r.slug} product={r} aspectClass="aspect-[3/4]" />
            ))}
          </div>
        </section>
      )}
    </>
  );
}

function Block({
  title, Icon, tint, children, className = "",
}: {
  title: string;
  Icon: LucideIcon;
  tint: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-3xl ${tint} p-5 md:p-6 ${className}`}>
      <div className="flex items-center gap-2">
        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/70">
          <Icon className="h-4 w-4 text-hotpink" strokeWidth={2.25} />
        </div>
        <div className="font-display text-lg font-semibold text-charcoal">{title}</div>
      </div>
      <div className="mt-3">{children}</div>
    </div>
  );
}
