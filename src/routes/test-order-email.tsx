// TEMPORARY test-only page — see src/lib/test-order-email.endpoint.ts for
// why this can't literally delete itself, and what "delete after one use"
// actually means here (durable server-side one-time guard, not file removal).
// Safe to delete this file once you've confirmed the email looks right.

import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

export const Route = createFileRoute("/test-order-email")({
  head: () => ({
    meta: [{ title: "Test order email — So Fetch" }],
  }),
  component: TestOrderEmailPage,
});

type Status = "idle" | "sending" | "sent" | "used" | "error";

function TestOrderEmailPage() {
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState<string>("");

  const send = async () => {
    setStatus("sending");
    try {
      const res = await fetch("/api/test-order-email", { method: "POST" });
      const body = (await res.json()) as { success: boolean; error?: string };

      if (body.success) {
        setStatus("sent");
        return;
      }

      if (res.status === 409) {
        setStatus("used");
        setMessage(body.error ?? "This test link has already been used once.");
        return;
      }

      setStatus("error");
      setMessage(body.error ?? "Something went wrong.");
    } catch {
      setStatus("error");
      setMessage("Network error — check your connection and try again.");
    }
  };

  return (
    <div className="mx-auto max-w-md px-6 py-20 text-center">
      <span className="grid h-12 w-12 mx-auto place-items-center rounded-2xl bg-hotpink">
        <span className="text-white text-xl">♥</span>
      </span>
      <h1 className="mt-4 font-display text-2xl font-bold text-charcoal">
        test the order confirmation email
      </h1>
      <p className="mt-2 text-sm text-charcoal/70">
        sends the real branded template from hello@sofetch.in to
        hello@sofetch.in. this link only works once — after a successful
        send, it's permanently used up.
      </p>

      <button
        onClick={send}
        disabled={status === "sending" || status === "sent" || status === "used"}
        className="mt-8 rounded-full bg-hotpink px-8 py-3 text-sm font-medium text-white transition hover:bg-hotpink/90 disabled:opacity-50"
      >
        {status === "sending" ? "sending…" : "send test email"}
      </button>

      {status === "sent" && (
        <p className="mt-4 text-sm font-medium text-charcoal">
          sent! check hello@sofetch.in — this link is now used up.
        </p>
      )}
      {status === "used" && (
        <p className="mt-4 text-sm font-medium text-charcoal/70">{message}</p>
      )}
      {status === "error" && (
        <p className="mt-4 text-sm font-medium text-red-600">{message}</p>
      )}
    </div>
  );
}
