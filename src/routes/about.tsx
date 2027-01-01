import { createFileRoute } from "@tanstack/react-router";
import lifestyleImg from "@/assets/lifestyle-gift.jpg";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About — So Fetch" },
      { name: "description", content: "Handmade gifts, made to order in India." },
    ],
  }),
  component: About,
});

function About() {
  return (
    <section className="container-page py-12 md:py-20">
      <div className="grid items-center gap-10 md:grid-cols-2">
        <div>
          <div className="text-xs uppercase tracking-wider text-charcoal/70">Our story</div>
          <h1 className="mt-2 font-display text-4xl md:text-5xl">Gifts made to be kept.</h1>
          <p className="mt-4 text-charcoal/80 leading-relaxed">
            So Fetch began with a simple thought: a gift should last longer than a week.
            We make keepsakes by hand in India, to sit on a shelf or a desk, or travel on a bag.
          </p>
          <p className="mt-4 text-charcoal/80 leading-relaxed">
            Choose something for a person you care about, add your own words, and we’ll make it for them.
          </p>
        </div>
        <div className="rounded-3xl overflow-hidden bg-oat">
          <img src={lifestyleImg} alt="A wrapped So Fetch gift" loading="lazy" className="aspect-[5/4] w-full object-cover" />
        </div>
      </div>

      <div className="mt-16 grid gap-6 sm:grid-cols-3">
        {[
          { t: "Handmade", s: "Every gift is stitched by hand, so no two are exactly alike." },
          { t: "Made in India", s: "Designed and produced in India by a small team we pay properly and treat well." },
          { t: "Built to keep", s: "Yarn flowers and soft toys that won’t wilt." },
        ].map((x) => (
          <div key={x.t} className="rounded-2xl bg-oat p-6">
            <div className="font-display text-xl">{x.t}</div>
            <p className="mt-2 text-sm text-charcoal/80">{x.s}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
