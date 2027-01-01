import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2 } from "lucide-react";
import { z } from "zod";

const successSearch = z.object({
  order_id: z.string().optional(),
  payment_id: z.string().optional(),
  name: z.string().optional(),
});

export const Route = createFileRoute("/order-success")({
  validateSearch: (search) => successSearch.parse(search),
  head: () => ({
    meta: [
      { title: "Order Confirmed — So Fetch" },
      { name: "description", content: "Your order has been placed successfully." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: OrderSuccessPage,
});

function OrderSuccessPage() {
  const { order_id, payment_id, name } = Route.useSearch();

  return (
    <section className="container-page py-16">
      <div className="mx-auto max-w-xl rounded-2xl border border-border bg-cream p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success/10 text-success">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h1 className="mt-4 font-display text-3xl">Thank you{name ? `, ${name}` : ""}!</h1>
        <p className="mt-2 text-charcoal/70">
          Your payment went through. We’ll make your gift and ship it in 2–3 working days.
        </p>

        <dl className="mt-6 grid gap-2 rounded-xl bg-oat p-4 text-left text-sm">
          {order_id && (
            <div className="flex justify-between gap-3">
              <dt className="text-charcoal/70">Order ID</dt>
              <dd className="font-mono text-charcoal break-all">{order_id}</dd>
            </div>
          )}
          {payment_id && (
            <div className="flex justify-between gap-3">
              <dt className="text-charcoal/70">Payment ID</dt>
              <dd className="font-mono text-charcoal break-all">{payment_id}</dd>
            </div>
          )}
          {name && (
            <div className="flex justify-between gap-3">
              <dt className="text-charcoal/70">Customer</dt>
              <dd className="text-charcoal">{name}</dd>
            </div>
          )}
        </dl>

        <p className="mt-6 text-sm text-charcoal/70">
          Questions about your order? Email{" "}
          <a href="mailto:hello@sofetch.in" className="underline">
            hello@sofetch.in
          </a>{" "}
          or visit our{" "}
          <Link to="/contact" className="underline">
            contact page
          </Link>
          .
        </p>

        <Link
          to="/shop"
          className="mt-6 inline-block rounded-full bg-charcoal px-5 py-2.5 text-sm font-medium text-cream"
        >
          Continue shopping
        </Link>
      </div>
    </section>
  );
}
