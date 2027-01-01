import { HeartHandshake, PackageCheck, ShieldCheck, Truck } from "lucide-react";

const items = [
  { Icon: Truck, t: "Free shipping", s: "In India, ₹1,499 or more" },
  { Icon: HeartHandshake, t: "Made to order", s: "Stitched just for you" },
  { Icon: PackageCheck, t: "Free gift note", s: "Printed, add at checkout" },
  { Icon: ShieldCheck, t: "Return policy", s: "Damage or defects, video needed" },
];

export function TrustRow() {
  return (
    <section className="border-y border-border bg-cream">
      <div className="container-page grid grid-cols-2 md:grid-cols-4 gap-y-5 py-5">
        {items.map(({ Icon, t, s }) => (
          <div key={t} className="flex items-center gap-3 px-2">
            <Icon className="h-5 w-5 text-charcoal" />
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-medium text-charcoal">{t}</div>
              <div className="text-[11px] sm:text-xs text-muted-foreground">{s}</div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
