// Remembers the customer's pincode for the current browser session (tab),
// so the delivery-date check doesn't have to be re-typed on every product
// page. Cleared automatically when the tab/session ends, or immediately if
// they type a different pincode — never silently overrides an explicit
// change with a stale one.
const KEY = "sofetch:pincode";

export function getSavedPincode(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(KEY);
  } catch {
    // Storage can throw in locked-down browser contexts (e.g. some
    // in-app browsers with storage disabled) — fail quiet, not fatal.
    return null;
  }
}

export function saveSessionPincode(pincode: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(KEY, pincode);
  } catch {
    // Ignore — worst case, the customer just has to type it again.
  }
}
