import { createFileRoute } from "@tanstack/react-router";

const FAQ = [
  { q: "How is each gift made?", a: "Each piece is made by hand after you order it. Small differences in colour, size and shape are normal." },
  { q: "How long does delivery take?", a: "We make your order and ship it in 2–3 working days (Monday to Friday). Delivery usually takes another 1–6 days, depending on your pincode. You can check an estimated date on any product page." },
  { q: "How much is shipping?", a: "Shipping is free on orders of ₹1,499 or more. Below that, it is ₹79." },
  { q: "Do you ship internationally?", a: "Not yet. For now, we ship within India." },
  { q: "Can I add a gift note?", a: "Yes. A printed note is free: write up to 200 characters at checkout. If you would like your note written by hand instead, add a handwritten note to your bag for ₹60." },
  { q: "What is your return policy?", a: "We accept returns or send a replacement only if your item arrives damaged or defective. Email hello@sofetch.in within 48 hours of delivery with your order number and a continuous unboxing video. See our Returns page for details." },
  { q: "What if they don’t like it?", a: "Because each gift is made to order, we can’t accept returns or exchanges for change of mind. If you have a question about a design, ask us before you order." },
  { q: "Can I order in bulk for events?", a: "Write to hello@sofetch.in with your details and we’ll reply within a day." },
];

// sync
export const Route = createFileRoute("/faq")({
  head: () => ({
    meta: [
      { title: "FAQ — So Fetch" },
      { name: "description", content: "Shipping, returns, custom orders and more." },
    ],
  }),
  component: FAQPage,
});

function FAQPage() {
  return (
    <section className="container-page py-12 md:py-20">
      <div className="max-w-2xl">
        <h1 className="font-display text-4xl md:text-5xl">Questions, answered.</h1>
        <p className="mt-2 text-charcoal/80">Can’t find your answer? Write to hello@sofetch.in.</p>
        <div className="mt-8 divide-y divide-border rounded-2xl border border-border bg-cream">
          {FAQ.map((f) => (
            <details key={f.q} className="group p-5">
              <summary className="cursor-pointer list-none font-medium text-charcoal flex items-center justify-between">
                {f.q}
                <span className="ml-4 text-charcoal/70 group-open:rotate-45 transition">+</span>
              </summary>
              <p className="mt-3 text-sm text-charcoal/80 leading-relaxed">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
