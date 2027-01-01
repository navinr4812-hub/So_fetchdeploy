// Shared delivery-window math — used by both the pre-purchase PincodeChecker
// (estimating from "now") and the post-purchase Track Order page (estimating
// from the order's actual created_at). Kept in one place so the promise made
// before checkout and the promise shown after checkout can never drift apart.
//
// Simple, conservative transit estimate based on pincode region from
// Ahilyanagar. First-digit zones cover all of India; we add a 2-3 day
// working-day making time before transit. Saturdays and Sundays are not
// working days. Transit is counted in calendar days. Public holidays are not
// accounted for.
const TRANSIT_DAYS: Record<string, [number, number]> = {
  "1": [3, 4], // Delhi, HR, HP, J&K, PB
  "2": [3, 4], // UP, UK
  "3": [3, 4], // RJ, GJ (north)
  "4": [1, 2], // MH, GJ, MP, CG, Goa — our home zone
  "5": [2, 3], // AP, KA, TS
  "6": [3, 4], // TN, KL, Puducherry
  "7": [4, 5], // OD, WB, NE
  "8": [4, 5], // BR, JH
  "9": [5, 6], // NE / APO / FPO
};

const PREP_DAYS: [number, number] = [2, 3];

export interface DeliveryWindow {
  from: Date;
  to: Date;
}

/** Estimate a delivery window starting from `from` (defaults to now). */
export function estimateDelivery(pincode: string, from: Date = new Date()): DeliveryWindow | null {
  if (!/^\d{6}$/.test(pincode)) return null;
  const transit = TRANSIT_DAYS[pincode[0]] ?? [4, 6];
  return {
    from: addDays(from, PREP_DAYS[0], transit[0]),
    to: addDays(from, PREP_DAYS[1], transit[1]),
  };
}

const DAY_MS = 24 * 60 * 60 * 1000;
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

// Weekdays are read in Indian time, so the server (UTC) and the shopper agree.
function addDays(from: Date, workingDays: number, calendarDays: number): Date {
  let time = from.getTime();
  for (let left = workingDays; left > 0;) {
    time += DAY_MS;
    const weekday = new Date(time + IST_OFFSET_MS).getUTCDay();
    if (weekday !== 0 && weekday !== 6) left--;
  }
  return new Date(time + calendarDays * DAY_MS);
}

export function formatDeliveryDate(date: Date): string {
  return date.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  });
}
