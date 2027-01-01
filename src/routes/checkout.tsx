import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Loader2, MessageCircle } from "lucide-react";
import { useCart } from "@/lib/cart";
import { formatINR } from "@/lib/products";
import {
  createRazorpayOrder,
  verifyRazorpayPayment,
  markRazorpayOrderFailed,
} from "@/lib/razorpay.functions";
import {
  loadRazorpayScript,
  type RazorpayPaymentResponse,
} from "@/lib/razorpay-checkout";
import { shippingFor } from "@/lib/order-totals";
import { PriceSync } from "@/components/PriceSync";
import { ADDONS_BY_ID } from "@/lib/addons";
import { whatsappLink } from "@/lib/contact";
import {
  FIELD_ORDER,
  INDIAN_STATES,
  UNION_TERRITORIES,
  validateCheckout,
  type CheckoutForm,
  type FieldErrors,
  type FieldName,
} from "@/lib/checkout-form";

export const Route = createFileRoute("/checkout")({
  head: () => ({
    meta: [
      { title: "Checkout — So Fetch" },
      { name: "description", content: "Securely complete your gift order." },
    ],
  }),
  component: CheckoutPage,
});

const INITIAL: CheckoutForm = {
  fullName: "",
  phone: "",
  email: "",
  line1: "",
  line2: "",
  city: "",
  state: "",
  pincode: "",
  giftNote: null,
};

const GIFT_NOTE_MAX = 200;
// Survives a refresh, so someone who may already have paid is not invited to pay again.
const UNCONFIRMED_KEY = "sofetch.payment.unconfirmed";

type Phase = "idle" | "starting" | "paying" | "confirming";
type Notice =
  | { kind: "cancelled" }
  | { kind: "failed" }
  | { kind: "error"; message: string; cartLink?: boolean }
  | { kind: "unconfirmed"; paymentId: string };

function CheckoutPage() {
  const navigate = useNavigate();
  const { lines, subtotal, clear, addons, toggleAddon, ready } = useCart();
  // Notes typed in an older bag are carried over so they are not lost.
  const oldNotes = lines.map((l) => l.giftNote?.trim()).filter(Boolean).join(" / ").slice(0, GIFT_NOTE_MAX);
  const [form, setForm] = useState<CheckoutForm>(INITIAL);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [phase, setPhase] = useState<Phase>("idle");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const noticeRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    try {
      const paymentId = sessionStorage.getItem(UNCONFIRMED_KEY);
      if (paymentId) setNotice({ kind: "unconfirmed", paymentId });
    } catch {}
  }, []);

  useEffect(() => {
    // Only one of the two copies is visible (phone or desktop).
    if (notice) noticeRefs.current.find((el) => el?.offsetParent)?.scrollIntoView({ block: "nearest" });
  }, [notice]);

  const shipping = shippingFor(subtotal);
  const total = subtotal + shipping;

  const productItems = lines.map((l) => ({
    slug: l.slug,
    name: l.name,
    qty: l.qty,
    price: l.price,
  }));

  const addonItems = addons
    .map((id) => ADDONS_BY_ID[id])
    .filter(Boolean)
    .map((a) => ({ slug: `addon:${a.id}`, name: `${a.name} (add-on)`, qty: 1, price: a.price }));

  const lineItems = [...productItems, ...addonItems];
  const itemCount = lineItems.reduce((n, l) => n + l.qty, 0);
  const needsGiftNote = addons.includes("handwritten-note");
  const note = form.giftNote ?? oldNotes;
  const busy = phase !== "idle";

  function update<K extends FieldName>(key: K, value: CheckoutForm[K]) {
    const next = { ...form, [key]: value };
    setForm(next);
    // Clear an error as soon as it is fixed; never add one while typing.
    if (errors[key] && !validateCheckout(next, next.giftNote ?? oldNotes, needsGiftNote)[key]) {
      setErrors((e) => ({ ...e, [key]: undefined }));
    }
  }

  function check(key: FieldName) {
    // Don't scold someone for tabbing past a field they haven't filled yet.
    if (!String(form[key] ?? "").trim()) return;
    setErrors((e) => ({ ...e, [key]: validateCheckout(form, note, needsGiftNote)[key] }));
  }

  function focusField(key: FieldName) {
    const el = document.getElementById(`co-${key}`);
    el?.scrollIntoView({ block: "center" });
    el?.focus({ preventScroll: true });
  }

  function field(key: Exclude<FieldName, "giftNote">) {
    return {
      id: `co-${key}`,
      name: key,
      value: form[key],
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => update(key, e.target.value),
      onBlur: () => check(key),
      "aria-invalid": errors[key] ? true : undefined,
      "aria-describedby": errors[key] ? `co-${key}-error` : undefined,
      className: inputCls,
    };
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || lines.length === 0 || notice?.kind === "unconfirmed") return;

    const found = validateCheckout(form, note, needsGiftNote);
    setErrors(found);
    const first = FIELD_ORDER.find((k) => found[k]);
    if (first) {
      setNotice(null);
      focusField(first);
      return;
    }

    setNotice(null);
    setPhase("starting");
    const stop = (n: Notice) => {
      setNotice(n);
      setPhase("idle");
    };

    try {
      if (!(await loadRazorpayScript())) {
        stop({ kind: "error", message: "The payment window didn't load. Check your connection and try again." });
        return;
      }

      const order = await createRazorpayOrder({
        data: {
          customer: {
            fullName: form.fullName.trim(),
            email: form.email.trim(),
            phone: form.phone.trim(),
            address: {
              line1: form.line1.trim(),
              line2: form.line2.trim(),
              city: form.city.trim(),
              state: form.state,
              pincode: form.pincode,
              country: "India",
            },
          },
          products: productItems.map((p) => ({ slug: p.slug, qty: p.qty })),
          addons,
          giftNote: note.trim() || undefined,
        },
      });

      // One payment window can report a failure and then succeed on a retry.
      let failed = false;
      let paid = false;
      const markFailed = (reason: "modal_closed" | "payment_failed") =>
        markRazorpayOrderFailed({ data: { razorpay_order_id: order.order_id, reason } }).catch(() => {});

      const rzp = new window.Razorpay!({
        key: order.key_id,
        amount: order.amount,
        currency: order.currency,
        name: "So Fetch",
        description: "Gift order",
        order_id: order.order_id,
        prefill: {
          name: form.fullName,
          email: form.email,
          contact: form.phone,
        },
        theme: { color: "#1a1a1a" },
        modal: {
          ondismiss: () => {
            if (paid) return;
            stop(failed ? { kind: "failed" } : { kind: "cancelled" });
            if (!failed) void markFailed("modal_closed");
          },
        },
        handler: async (response: RazorpayPaymentResponse) => {
          paid = true;
          setNotice(null);
          setPhase("confirming");
          const paymentId = response.razorpay_payment_id;
          // Saved before verifying, so a refresh mid-check still warns against paying twice.
          try { sessionStorage.setItem(UNCONFIRMED_KEY, paymentId); } catch {}
          let result: Awaited<ReturnType<typeof verifyRazorpayPayment>>;
          try {
            result = await verifyRazorpayPayment({ data: response });
          } catch (verifyErr) {
            console.error(verifyErr);
            stop({ kind: "unconfirmed", paymentId });
            return;
          }
          if (!result.success) {
            stop({ kind: "unconfirmed", paymentId });
            return;
          }
          try { sessionStorage.removeItem(UNCONFIRMED_KEY); } catch {}
          clear();
          await navigate({
            to: "/order-success",
            search: {
              order_id: result.internal_order_id,
              payment_id: paymentId,
              name: result.customer_name,
            },
          });
        },
      });

      rzp.on("payment.failed", (resp: unknown) => {
        console.error("Payment failed", resp);
        failed = true;
        stop({ kind: "failed" });
        void markFailed("payment_failed");
      });

      rzp.open();
      setPhase("paying");
    } catch (err) {
      console.error(err);
      const message = err instanceof Error ? err.message : "";
      if (/unavailable|not available/i.test(message)) {
        stop({ kind: "error", message: "Something in your bag is no longer available. Remove it and try again.", cartLink: true });
      } else {
        stop({ kind: "error", message: "We couldn't start the payment. Please try again in a moment." });
      }
    }
  }

  function retryAfterUnconfirmed() {
    try { sessionStorage.removeItem(UNCONFIRMED_KEY); } catch {}
    setNotice(null);
  }

  if (phase === "confirming") {
    return (
      <section className="container-page py-24 text-center" role="status">
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-hotpink" />
        <h1 className="mt-4 font-display text-2xl">Confirming your payment…</h1>
        <p className="mt-2 text-charcoal/70">Please keep this page open.</p>
      </section>
    );
  }

  if (!ready) {
    return (
      <section className="container-page py-24 text-center" role="status">
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-hotpink" />
        <p className="mt-3 text-charcoal/70">Loading your bag…</p>
      </section>
    );
  }

  if (lines.length === 0) {
    return (
      <section className="container-page py-16 text-center">
        <h1 className="font-display text-3xl">Your bag is empty</h1>
        <p className="mt-2 text-charcoal/70">Add a gift before checking out.</p>
        <Link
          to="/shop"
          className="mt-6 inline-block rounded-full bg-charcoal px-5 py-2.5 text-sm font-medium text-cream"
        >
          Browse gifts
        </Link>
      </section>
    );
  }

  const errorCount = FIELD_ORDER.filter((k) => errors[k]).length;

  // Rendered at the end of the form on phones and under the summary on desktop.
  const payBox = (slot: number) => (
    <div>
      {notice && (
        <div
          ref={(el) => { noticeRefs.current[slot] = el; }}
          role="alert"
          className="mb-3 rounded-2xl border-2 border-hotpink bg-blush p-4 text-sm text-charcoal"
        >
          <PaymentNotice notice={notice} total={total} />
          {notice.kind === "unconfirmed" && (
            <button type="button" onClick={retryAfterUnconfirmed} className="mt-2 block min-h-11 text-left underline">
              I've checked and no money left my account. Let me try again.
            </button>
          )}
        </div>
      )}
      {errorCount > 0 && (
        <p role="status" className="mb-2 text-center text-sm font-medium text-destructive">
          Check {errorCount === 1 ? "the highlighted field" : `the ${errorCount} highlighted fields`} above.
        </p>
      )}
      {notice?.kind !== "unconfirmed" && (
        <button
          type="submit"
          disabled={busy}
          className="flex min-h-13 w-full items-center justify-center gap-2 rounded-full bg-charcoal px-4 py-3.5 text-base font-semibold text-cream disabled:opacity-70"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          {phase === "starting"
            ? "Opening secure payment…"
            : phase === "paying"
              ? "Finish in the payment window"
              : notice?.kind === "failed" || notice?.kind === "cancelled"
                ? `Try again · ${formatINR(total)}`
                : `Pay ${formatINR(total)}`}
        </button>
      )}
      <p className="mt-3 text-center text-[11px] text-muted-foreground">
        Secured by Razorpay · UPI, Cards, Netbanking, Wallets
      </p>
    </div>
  );

  return (
    <section className="container-page py-6 md:py-12">
      <PriceSync />
      <h1 className="font-display text-3xl md:text-4xl">Checkout</h1>
      <p className="mt-1 text-sm text-charcoal/70">
        Guest checkout — no account required.
      </p>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="mt-5 grid gap-5 lg:mt-8 lg:grid-cols-[1fr_360px] lg:gap-8"
      >
        {/* First in the page so phones see it at the top; right-hand column on desktop. */}
        <aside className="min-w-0 lg:sticky lg:top-24 lg:col-start-2 lg:row-start-1 lg:self-start">
          <div className="rounded-2xl border border-hotpink/30 bg-white px-4 py-3 lg:p-5">
            <button
              type="button"
              onClick={() => setSummaryOpen((o) => !o)}
              aria-expanded={summaryOpen}
              aria-controls="co-summary"
              className="flex w-full items-center gap-3 text-left lg:hidden"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">
                  {itemCount} {itemCount === 1 ? "item" : "items"} ·{" "}
                  {shipping === 0 ? "free shipping" : `${formatINR(shipping)} shipping`}
                </span>
                <span className="block truncate text-xs text-charcoal/70">
                  {lineItems.map((l) => l.name.replace(" (add-on)", "")).join(", ")}
                </span>
              </span>
              <span className="font-display text-xl font-semibold">{formatINR(total)}</span>
              <ChevronDown className={`h-5 w-5 shrink-0 text-hotpink transition-transform ${summaryOpen ? "rotate-180" : ""}`} />
            </button>

            <div id="co-summary" className={`${summaryOpen ? "mt-3 border-t border-border pt-3" : "hidden"} lg:mt-0 lg:block lg:border-0 lg:pt-0`}>
              <div className="hidden font-display text-xl lg:block">Order summary</div>
              <ul className="space-y-3 text-sm lg:mt-4">
                {lineItems.map((l) => (
                  <li key={l.slug} className="flex justify-between gap-3">
                    <span className="min-w-0 text-charcoal/80">
                      {l.name} <span className="text-muted-foreground">× {l.qty}</span>
                    </span>
                    <span>{formatINR(l.price * l.qty)}</span>
                  </li>
                ))}
              </ul>
              <dl className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
                <div className="flex justify-between">
                  <dt className="text-charcoal/80">Subtotal</dt>
                  <dd>{formatINR(subtotal)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-charcoal/80">Shipping</dt>
                  <dd>{shipping === 0 ? "Free" : formatINR(shipping)}</dd>
                </div>
                <div className="mt-2 flex justify-between border-t border-border pt-2 text-base font-semibold">
                  <dt>Total</dt>
                  <dd>{formatINR(total)}</dd>
                </div>
              </dl>
              <Link to="/cart" className="mt-3 inline-block text-sm text-hotpink underline">
                Edit bag
              </Link>
            </div>
          </div>
          <div className="mt-4 hidden lg:block">{payBox(0)}</div>
        </aside>

        <div className="min-w-0 space-y-5 lg:col-start-1 lg:row-start-1">
          <fieldset disabled={busy} className={fieldsetCls}>
            <legend className={legendCls}>Contact</legend>
            <div className="grid gap-4 md:grid-cols-2">
              <Field name="fullName" label="Full name" error={errors.fullName}>
                <input {...field("fullName")} type="text" autoComplete="name" autoCapitalize="words" maxLength={120} required />
              </Field>
              <Field name="phone" label="Mobile number" error={errors.phone}>
                <input {...field("phone")} type="tel" inputMode="tel" autoComplete="tel" maxLength={20} required />
              </Field>
              <Field name="email" label="Email" error={errors.email} className="md:col-span-2">
                <input {...field("email")} type="email" inputMode="email" autoComplete="email" autoCapitalize="none" maxLength={200} required />
              </Field>
            </div>
          </fieldset>

          <fieldset disabled={busy} className={fieldsetCls}>
            <legend className={legendCls}>Shipping address</legend>
            <div className="grid gap-4 md:grid-cols-2">
              <Field name="line1" label="House number and street" error={errors.line1} className="md:col-span-2">
                <input {...field("line1")} type="text" autoComplete="address-line1" maxLength={200} required />
              </Field>
              <Field name="line2" label="Area or landmark" optional className="md:col-span-2">
                <input {...field("line2")} type="text" autoComplete="address-line2" maxLength={200} />
              </Field>
              <Field name="city" label="City" error={errors.city}>
                <input {...field("city")} type="text" autoComplete="address-level2" autoCapitalize="words" maxLength={100} required />
              </Field>
              <Field name="state" label="State" error={errors.state}>
                <select {...field("state")} autoComplete="address-level1" required>
                  <option value="">Choose a state</option>
                  <optgroup label="States">
                    {INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}
                  </optgroup>
                  <optgroup label="Union territories">
                    {UNION_TERRITORIES.map((s) => <option key={s}>{s}</option>)}
                  </optgroup>
                </select>
              </Field>
              <Field name="pincode" label="Pincode" error={errors.pincode}>
                <input
                  {...field("pincode")}
                  onChange={(e) => update("pincode", e.target.value.replace(/\D/g, "").slice(0, 6))}
                  type="text"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  required
                />
              </Field>
              <div className="self-end pb-3 text-sm text-charcoal/70">Country: India</div>
            </div>
          </fieldset>

          <fieldset disabled={busy} className={fieldsetCls}>
            <legend className={legendCls}>Gift note</legend>
            <Field
              name="giftNote"
              label={needsGiftNote ? "Your handwritten note" : "Free printed gift note"}
              optional={!needsGiftNote}
              error={errors.giftNote}
            >
              <textarea
                id="co-giftNote"
                value={note}
                onChange={(e) => update("giftNote", e.target.value.slice(0, GIFT_NOTE_MAX))}
                rows={3}
                maxLength={GIFT_NOTE_MAX}
                placeholder="e.g. Happy birthday! Every year with you is the best one yet. — Rhea"
                className={`${inputCls} resize-none`}
                aria-invalid={errors.giftNote ? true : undefined}
                aria-describedby={errors.giftNote ? "co-giftNote-error" : undefined}
                required={needsGiftNote}
              />
            </Field>
            <div className="mt-1 flex items-center justify-between gap-3 text-xs text-charcoal/70">
              {needsGiftNote ? (
                <button
                  type="button"
                  onClick={() => {
                    toggleAddon("handwritten-note");
                    setErrors((e) => ({ ...e, giftNote: undefined }));
                  }}
                  className="min-h-11 underline"
                >
                  Remove handwritten note ({formatINR(ADDONS_BY_ID["handwritten-note"].price)})
                </button>
              ) : <span />}
              <span>{note.length}/{GIFT_NOTE_MAX}</span>
            </div>
          </fieldset>

          <div className="lg:hidden">{payBox(1)}</div>
        </div>
      </form>
    </section>
  );
}

function PaymentNotice({ notice, total }: { notice: Notice; total: number }) {
  const help = (text: string) => (
    <a
      href={whatsappLink(text)}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-2 flex min-h-11 items-center gap-2 font-medium underline"
    >
      <MessageCircle className="h-4 w-4 text-hotpink" /> Message us on WhatsApp
    </a>
  );

  if (notice.kind === "unconfirmed") {
    return (
      <>
        <p className="font-semibold">We couldn't confirm your payment yet. Please don't pay again.</p>
        <p className="mt-1">If money left your account, send us this payment ID:</p>
        <p className="mt-1 break-all font-mono text-xs">{notice.paymentId}</p>
        {help(`Hi So Fetch! My payment needs checking.\nPayment ID: ${notice.paymentId}`)}
      </>
    );
  }
  if (notice.kind === "error") {
    return (
      <>
        <p className="font-semibold">{notice.message}</p>
        {notice.cartLink && <Link to="/cart" className="mt-2 inline-block underline">Open your bag</Link>}
      </>
    );
  }
  return (
    <>
      <p className="font-semibold">
        {notice.kind === "failed" ? "Your payment didn't go through." : "Payment cancelled."}
      </p>
      <p className="mt-1">
        Your bag and details are still here. If money left your account, message us before paying again.
      </p>
      {help(`Hi So Fetch! I need help with a payment of ${formatINR(total)}.`)}
    </>
  );
}

const inputCls =
  "w-full min-h-12 rounded-xl border border-charcoal/20 bg-white px-3.5 py-2.5 text-base outline-none focus:border-hotpink focus:ring-2 focus:ring-hotpink/30 aria-[invalid=true]:border-destructive aria-[invalid=true]:ring-1 aria-[invalid=true]:ring-destructive disabled:opacity-60";
const fieldsetCls = "min-w-0 rounded-2xl border border-border bg-cream p-4 md:p-5";
const legendCls = "px-2 font-display text-lg font-semibold";

function Field({
  name,
  label,
  optional,
  error,
  children,
  className = "",
}: {
  name: FieldName;
  label: string;
  optional?: boolean;
  error?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`min-w-0 ${className}`}>
      <label htmlFor={`co-${name}`} className="mb-1 block text-sm font-medium text-charcoal/80">
        {label} {optional && <span className="font-normal text-charcoal/70">(optional)</span>}
      </label>
      {children}
      {error && (
        <p id={`co-${name}-error`} className="mt-1 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
