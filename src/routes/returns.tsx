import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/returns")({
  head: () => ({
    meta: [
      { title: "Return Policy — So Fetch" },
      { name: "description", content: "So Fetch items are handmade to order. Returns are accepted only for damaged or defective items, reported within 48 hours with an unboxing video." },
      { property: "og:title", content: "Return Policy — So Fetch" },
      { property: "og:description", content: "Made-to-order handmade gifts. Returns for damaged or defective items only, with an unboxing video." },
    ],
  }),
  component: ReturnsPage,
});

function ReturnsPage() {
  return (
    <section className="container-page py-12 md:py-20">
      <div className="max-w-2xl">
        <h1 className="font-display text-4xl md:text-5xl">Return Policy</h1>
        <p className="mt-3 text-charcoal/80">
          Every So Fetch piece is handmade to order, just for you. Because of this,
          please read this policy before you order.
        </p>

        <div className="mt-8 space-y-6 text-charcoal/85">
          <Section title="Made to order">
            <p>
              Each item is crocheted and assembled by hand once you order it. Since
              nothing is mass-produced or pre-stocked, we are unable to offer returns
              or exchanges for change of mind, or if the item isn’t what you
              hoped for.
            </p>
          </Section>

          <Section title="We do not accept returns for">
            <ul className="list-disc space-y-1.5 pl-5">
              <li>Change of mind or "I don't like it".</li>
              <li>Slight variations in colour, size, or styling — every handmade piece is unique.</li>
              <li>Delays caused by the courier once the order has shipped.</li>
            </ul>
          </Section>

          <Section title="When we do accept returns">
            <p>
              We will accept a return or send a replacement only if your item arrives
              <span className="font-medium text-charcoal"> damaged or defective</span>, and only when
              <span className="font-medium text-charcoal"> a clear, continuous unboxing video</span> is
              available as proof.
            </p>
            <ul className="mt-3 list-disc space-y-1.5 pl-5">
              <li>
                The unboxing video must start before the package is opened and show
                the sealed parcel, the opening, and the damage in one unedited clip.
              </li>
              <li>
                Without an unboxing video, we can’t accept a claim.
              </li>
              <li>
                Report damage or a defect within 48 hours of delivery.
              </li>
            </ul>
          </Section>

          <Section title="How to report damage or a defect">
            <p>
              Email{" "}
              <a href="mailto:hello@sofetch.in" className="underline">hello@sofetch.in</a>{" "}
              within 48 hours of delivery with your order number and the unboxing
              video. Once we’ve checked it, we’ll arrange a replacement or refund.
            </p>
          </Section>
        </div>
      </div>
    </section>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-cream p-5 md:p-6">
      <h2 className="font-display text-xl text-charcoal">{title}</h2>
      <div className="mt-3 text-sm leading-relaxed">{children}</div>
    </div>
  );
}
