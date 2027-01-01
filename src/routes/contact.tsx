import { createFileRoute } from "@tanstack/react-router";
import { Instagram, Mail, MessageCircle } from "lucide-react";
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, whatsappLink } from "@/lib/contact";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact — So Fetch" },
      { name: "description", content: "Ask us about orders, custom gifts or anything else." },
    ],
  }),
  component: Contact,
});

function Contact() {
  return (
    <section className="container-page py-12 md:py-20">
      <div className="grid gap-12">
        <div className="max-w-xl">
          <h1 className="font-display text-4xl md:text-5xl">Talk to us.</h1>
          <p className="mt-3 text-charcoal/80 max-w-[44ch]">
            We usually reply within a few hours, and always within a day.
          </p>
          <div className="mt-8 space-y-4">
            <a
              href={whatsappLink("Hi So Fetch!")}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 rounded-xl border border-border bg-cream p-4 hover:bg-oat"
            >
              <MessageCircle className="h-5 w-5" />
              <div>
                <div className="font-medium">WhatsApp: +91 77749 90108</div>
                <div className="text-xs text-charcoal/70">Fastest — Mon–Sat, 10 AM – 7 PM IST</div>
              </div>
            </a>
            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 rounded-xl border border-border bg-cream p-4 hover:bg-oat"
            >
              <Instagram className="h-5 w-5" />
              <div>
                <div className="font-medium">@{INSTAGRAM_HANDLE}</div>
                <div className="text-xs text-charcoal/70">Send us a message on Instagram</div>
              </div>
            </a>
            <a
              href="mailto:hello@sofetch.in"
              className="flex items-center gap-3 rounded-xl border border-border bg-cream p-4 hover:bg-oat"
            >
              <Mail className="h-5 w-5" />
              <div>
                <div className="font-medium">hello@sofetch.in</div>
                <div className="text-xs text-charcoal/70">Email us for help with an order</div>
              </div>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
