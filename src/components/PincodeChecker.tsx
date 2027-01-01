import { useEffect, useState } from "react";
import { Truck } from "lucide-react";
import { estimateDelivery, formatDeliveryDate } from "@/lib/delivery-estimate";
import { getSavedPincode, saveSessionPincode } from "@/lib/pincode-session";

export function PincodeChecker() {
  const [pin, setPin] = useState("");
  const [result, setResult] = useState<null | { from: Date; to: Date }>(null);
  const [error, setError] = useState<string | null>(null);

  function check(e?: React.FormEvent, pinOverride?: string) {
    e?.preventDefault();
    setError(null);
    setResult(null);
    const estimate = estimateDelivery(pinOverride ?? pin);
    if (!estimate) {
      setError("Enter a valid 6-digit pincode.");
      return;
    }
    setResult(estimate);
    saveSessionPincode(pinOverride ?? pin);
  }

  // On mount, silently reuse whatever pincode was checked earlier this
  // session — no re-typing required unless they change it themselves.
  useEffect(() => {
    const saved = getSavedPincode();
    if (saved) {
      setPin(saved);
      check(undefined, saved);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="rounded-2xl border border-border bg-cream p-4">
      <div className="flex items-center gap-2 text-sm font-medium text-charcoal">
        <Truck className="h-4 w-4" /> Check delivery date
      </div>
      <form onSubmit={check} className="mt-3 flex gap-2">
        <input
          inputMode="numeric"
          maxLength={6}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
          placeholder="Enter pincode"
          className="flex-1 rounded-full border border-border bg-cream px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-charcoal/20"
        />
        <button
          type="submit"
          className="rounded-full bg-charcoal px-4 py-2.5 text-sm font-medium text-cream"
        >
          Check
        </button>
      </form>
      {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
      {result && (
        <div className="mt-3 rounded-xl bg-oat/60 p-3 text-sm">
          <div className="font-medium text-charcoal">
            Estimated delivery: {formatDeliveryDate(result.from)} – {formatDeliveryDate(result.to)}
          </div>
          <div className="mt-0.5 text-xs text-charcoal/70">
            Made to order in 2–3 working days, then shipped from Ahilyanagar.
          </div>
        </div>
      )}
    </div>
  );
}
