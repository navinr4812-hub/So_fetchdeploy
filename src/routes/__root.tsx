import { usePauseVideosForReducedMotion } from "@/hooks/use-dialog";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { AnnouncementBar } from "@/components/AnnouncementBar";
import { CartProvider } from "@/lib/cart";
import { ProductsProvider } from "@/lib/products-store";
import { CartDrawer } from "@/components/CartDrawer";
import { Toaster } from "@/components/ui/sonner";

function NotFoundComponent() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="font-display text-6xl text-charcoal">404</h1>
        <p className="mt-3 text-charcoal/80">
          We couldn't find this page. Maybe browse some gifts instead?
        </p>
        <div className="mt-6">
          <Link
            to="/shop"
            className="inline-flex items-center justify-center rounded-full bg-charcoal px-5 py-2.5 text-sm font-medium text-cream"
          >
            Browse gifts
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="font-display text-2xl text-charcoal">Something didn't load</h1>
        <p className="mt-2 text-sm text-charcoal/80">Try again or head back home.</p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => { router.invalidate(); reset(); }}
            className="rounded-full bg-charcoal px-5 py-2.5 text-sm font-medium text-cream"
          >
            Try again
          </button>
          <a href="/" className="rounded-full border border-border bg-cream px-5 py-2.5 text-sm font-medium">
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "So Fetch — Thoughtful handmade gifts, delivered across India" },
      { name: "description", content: "Handmade crochet bouquets, plushies & keepsake gifts. Free shipping in India on orders of ₹1,499 or more. Made to order." },
      { name: "author", content: "So Fetch" },
      { property: "og:title", content: "So Fetch — Thoughtful handmade gifts" },
      { property: "og:description", content: "Handmade crochet bouquets, plushies & keepsake gifts. Made in India." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        // Dropped the Fraunces "opsz" variable axis (0,9..144 -> a fixed,
        // static instance per weight) — that continuous optical-size axis
        // was pulling down a much larger variable font file for a visual
        // effect the site never actually uses (no optical-size animation).
        // Weights/styles here are trimmed to what's actually referenced in
        // the codebase (font-bold/semibold/medium + the one italic use).
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Fraunces:ital,wght@0,400;0,500;0,600;0,700;1,700&family=Caveat:wght@500;600;700&family=Inter:wght@400;500;600&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        {/* Google tag (gtag.js) — hardcoded here (rather than via
            head().scripts) so it's guaranteed to be present in the
            server-rendered HTML, immediately after <head>, as required
            by Google Analytics' install check. */}
        <script
          async
          src="https://www.googletagmanager.com/gtag/js?id=G-EGL29DG44S"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', 'G-EGL29DG44S');
            `,
          }}
        />
        {/* Microsoft Clarity */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function(c,l,a,r,i,t,y){
                c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
                t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
                y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
              })(window, document, "clarity", "script", "xr7uvwtflf");
            `,
          }}
        />
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  usePauseVideosForReducedMotion();
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <ProductsProvider>
        <CartProvider>
          <AnnouncementBar />
          <Header />
          <main className="min-h-[60vh]">
            <Outlet />
          </main>
          <Footer />
          <CartDrawer />
          <Toaster position="bottom-center" />
        </CartProvider>
      </ProductsProvider>
    </QueryClientProvider>
  );
}
