// Single source of truth for our contact handles. Keep links going to the right
// place by importing from here instead of hardcoding.

export const WHATSAPP_NUMBER = "917774990108"; // E.164 without '+'
export const INSTAGRAM_HANDLE = "sofetchcraft";
export const INSTAGRAM_URL = `https://instagram.com/${INSTAGRAM_HANDLE}`;

export function whatsappLink(message?: string) {
  const base = `https://wa.me/${WHATSAPP_NUMBER}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}
