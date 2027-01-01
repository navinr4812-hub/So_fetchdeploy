// Checkout fields, validation and the list of Indian states and union territories.
import { z } from "zod";

export const INDIAN_STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat",
  "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh",
  "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab",
  "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh",
  "Uttarakhand", "West Bengal",
] as const;

export const UNION_TERRITORIES = [
  "Andaman and Nicobar Islands", "Chandigarh", "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi", "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry",
] as const;

export interface CheckoutForm {
  fullName: string;
  phone: string;
  email: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  pincode: string;
  /** null = not typed yet, so a note saved in an older bag can be shown. */
  giftNote: string | null;
}

export type FieldName = keyof CheckoutForm;
export type FieldErrors = Partial<Record<FieldName, string>>;

// Same order as on screen, so the first error found is the highest on the page.
export const FIELD_ORDER: FieldName[] = [
  "fullName", "phone", "email", "line1", "line2", "city", "state", "pincode", "giftNote",
];

// Indian mobile (with or without +91 / 0), or a foreign number written with "+".
function isPhone(value: string) {
  const v = value.replace(/[\s\-()]/g, "");
  return /^(\+91|91|0)?[6-9]\d{9}$/.test(v) || /^\+(?!91)\d{8,14}$/.test(v);
}

export function validateCheckout(f: CheckoutForm, note: string, noteRequired: boolean): FieldErrors {
  const e: FieldErrors = {};
  if (f.fullName.trim().length < 2) e.fullName = "Enter your full name.";
  if (!isPhone(f.phone)) e.phone = "Enter a 10-digit mobile number. Outside India, start with + and the country code.";
  if (!z.string().email().safeParse(f.email.trim()).success) e.email = "Enter an email like name@example.com.";
  if (!f.line1.trim()) e.line1 = "Enter the house number and street.";
  if (!f.city.trim()) e.city = "Enter the city or town.";
  if (!f.state) e.state = "Choose a state or union territory.";
  if (!/^[1-9]\d{5}$/.test(f.pincode)) e.pincode = "Enter the 6-digit pincode.";
  if (noteRequired && !note.trim()) e.giftNote = "Write your message, or remove the handwritten note.";
  return e;
}
