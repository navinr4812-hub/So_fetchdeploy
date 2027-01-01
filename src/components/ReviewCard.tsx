import type { ReviewRow } from "@/lib/reviews.functions";

export function ReviewCard({
  review,
  priority,
}: {
  review: ReviewRow;
  priority?: boolean;
}) {
  return (
    <div className="group relative overflow-hidden rounded-2xl">
      <img
        src={review.image_url}
        alt="real customer photo"
        loading={priority ? "eager" : "lazy"}
        className="w-full block"
      />
      {/* Badge — same style as "best seller" pill */}
      <span className="absolute left-2 top-2 rounded-full bg-white/95 px-2.5 py-0.5 text-[9px] font-semibold text-hotpink shadow-sm">
        ✿ real customer
      </span>
    </div>
  );
}
