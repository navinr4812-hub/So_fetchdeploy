// Soft pastel marquee — dreamy gifting reminders on a blush bar.
export function AnnouncementBar() {
  const items = [
    "free shipping in India on orders of ₹1,499 or more ✿",
    "handmade, ships in 2–3 working days ✿",
    "made to order, just for you ✿",
    "free printed gift note at checkout ✿",
  ];
  const track = [...items, ...items];
  return (
    <div role="region" aria-label="Announcements" className="bg-[color:var(--blush)] text-charcoal/80 text-xs overflow-hidden">
      <div className="relative flex whitespace-nowrap py-2">
        <div className="flex shrink-0 animate-marquee gap-10 pr-10">
          {track.map((t, i) => (
            <span key={i} className="inline-flex items-center gap-10">
              {t}
              <span aria-hidden className="text-hotpink">♡</span>
            </span>
          ))}
        </div>
        <div aria-hidden className="flex shrink-0 animate-marquee gap-10 pr-10">
          {track.map((t, i) => (
            <span key={`b-${i}`} className="inline-flex items-center gap-10">
              {t}
              <span aria-hidden className="text-hotpink">♡</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
