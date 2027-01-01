/**
 * Downscale + re-compress an image in the browser before it ever gets
 * uploaded. Photos straight off a phone camera are routinely 3000px+ and
 * several MB — far more resolution than any card, gallery, or marquee on the
 * site displays. That excess is dead weight every visitor pays for on every
 * page load, and it's also invisible to the person uploading (a preview
 * looks identical either way). Capping the long edge and re-encoding at a
 * high JPEG quality keeps images visually indistinguishable from the
 * original while cutting file size dramatically.
 *
 * Small files are left untouched — there's nothing to gain there, and it
 * avoids a pointless re-encode for icons/logos/already-optimized assets.
 */
export async function prepareImageForUpload(
  file: File,
  { maxDim = 1800, quality = 0.85, skipBelowBytes = 300 * 1024 } = {},
): Promise<{ blob: Blob; contentType: string }> {
  if (
    file.size < skipBelowBytes ||
    !file.type.startsWith("image/") ||
    file.type === "image/svg+xml" ||
    file.type === "image/gif" // don't break animated GIFs
  ) {
    return { blob: file, contentType: file.type || "application/octet-stream" };
  }
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return { blob: file, contentType: file.type || "image/jpeg" };
    ctx.drawImage(bitmap, 0, 0, w, h);
    // Keep PNGs as PNG (likely relies on transparency); everything else
    // becomes JPEG, which compresses photos far better than PNG does.
    const outType = file.type === "image/png" ? "image/png" : "image/jpeg";
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, outType, quality));
    return blob ? { blob, contentType: outType } : { blob: file, contentType: file.type || "image/jpeg" };
  } catch {
    // If anything about the resize pipeline fails, just upload the
    // original rather than blocking the upload entirely.
    return { blob: file, contentType: file.type || "image/jpeg" };
  }
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => {
      const s = String(r.result);
      const i = s.indexOf("base64,");
      resolve(i >= 0 ? s.slice(i + 7) : s);
    };
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}
