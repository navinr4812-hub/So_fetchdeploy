import { Link } from "@tanstack/react-router";
import { Heart, Instagram, Mail, MessageCircle } from "lucide-react";
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, whatsappLink } from "@/lib/contact";

export function Footer() {
  return (
    <footer className="container-page py-4 md:py-8">
      <div className="rounded-[2.5rem] surface-dream p-5 md:p-12">
        <div className="grid gap-0 md:gap-10 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div>
            <Link to="/" className="flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-2xl bg-hotpink">
                <Heart className="h-5 w-5 fill-white text-white" />
              </span>
              <span className="font-display text-2xl font-bold">so fetch</span>
            </Link>
            <p className="hidden md:block mt-3 text-sm text-charcoal/75 max-w-[32ch]">
              a soft place on the internet for gifting the people you're weirdly obsessed with.
            </p>
            <div className="my-4 md:mb-0 flex items-center gap-2">
              <a href={INSTAGRAM_URL} aria-label="Instagram" target="_blank" rel="noopener noreferrer"
                 className="grid h-9 w-9 place-items-center rounded-full bg-white/70 hover:bg-white transition">
                <Instagram className="h-4 w-4 text-hotpink" />
              </a>
              <a href={whatsappLink("Hi So Fetch!")} aria-label="WhatsApp" target="_blank" rel="noopener noreferrer"
                 className="grid h-9 w-9 place-items-center rounded-full bg-white/70 hover:bg-white transition">
                <MessageCircle className="h-4 w-4 text-hotpink" />
              </a>
              <a href="mailto:hello@sofetch.in" aria-label="Email us"
                 className="grid h-9 w-9 place-items-center rounded-full bg-white/70 hover:bg-white transition">
                <Mail className="h-4 w-4 text-hotpink" />
              </a>
            </div>
          </div>
          <FooterCol
            title="explore"
            links={[
              { to: "/bouquets", label: "bouquets" },
              { to: "/plushies", label: "plushies" },
              { to: "/keychains", label: "keychains" },
              { to: "/plushie-bouquets", label: "plushie bouquets" },
              { to: "/single-flowers", label: "single flowers" },
              { to: "/best-sellers", label: "best sellers" },
            ]}
          />
          <FooterCol
            title="occasions"
            links={[
              { to: "/occasion/birthday", label: "birthday" },
              { to: "/occasion/anniversary", label: "anniversary" },
              { to: "/occasion/just-because", label: "just because" },
              { to: "/occasion/sorry", label: "sorry" },
              { to: "/occasion/thank-you", label: "thank you" },
            ]}
          />
          <FooterCol
            title="company"
            links={[
              { to: "/about", label: "about us" },
              { to: "/contact", label: "contact" },
              { to: "/faq", label: "faq" },
              { to: "/returns", label: "return policy" },
              { to: "/track-order", label: "track order" },
            ]}
          />
        </div>
        <div className="mt-4 md:mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-white/60 pt-5 text-xs text-charcoal/70">
          <span>© {new Date().getFullYear()} so fetch. made with <Heart className="inline h-3 w-3 fill-hotpink text-hotpink" /> for soft hearts. @{INSTAGRAM_HANDLE}</span>
          <span className="hidden md:inline">be kind, send flowers 💐</span>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: { to: string; label: string }[] }) {
  const list = (
    <ul className="mt-3 space-y-2 text-sm">
      {links.map((l) => (
        <li key={l.to}>
          <Link to={l.to} className="text-charcoal/75 hover:text-hotpink transition">
            {l.label}
          </Link>
        </li>
      ))}
    </ul>
  );
  return (
    <>
      <details className="border-t border-white/60 md:hidden">
        <summary className="cursor-pointer py-3 text-sm font-semibold text-charcoal">{title}</summary>
        <div className="pb-3">{list}</div>
      </details>
      <div className="hidden md:block">
        <div className="text-sm font-semibold text-charcoal">{title}</div>
        {list}
      </div>
    </>
  );
}
