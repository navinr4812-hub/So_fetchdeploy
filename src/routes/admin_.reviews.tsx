import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import {
  adminListReviews,
  adminCreateReview,
  adminDeleteReview,
  adminMigrateLegacyReviewImages,
  type ReviewRow,
} from "@/lib/reviews.functions";
import { adminUploadProductImage } from "@/lib/admin-products.functions";
import { prepareImageForUpload, blobToBase64 } from "@/lib/image-prep";

export const Route = createFileRoute("/admin_/reviews")({
  head: () => ({ meta: [{ title: "Reviews — Admin" }, { name: "robots", content: "noindex,nofollow" }] }),
  component: AdminReviewsPage,
});

const PW_KEY = "sofetch_admin_pw";
// This is a cap on the *original* file before it's downscaled/compressed —
// generous, since the compression step is what actually keeps stored images
// small. Raw camera photos in the tens of MB still get processed down to a
// small file before upload.
const MAX_BYTES = 20 * 1024 * 1024;

function AdminReviewsPage() {
  const [pw, setPw] = useState<string | null>(null);
  useEffect(() => {
    if (typeof window === "undefined") return;
    setPw(sessionStorage.getItem(PW_KEY));
  }, []);
  if (!pw) {
    return (
      <div className="min-h-screen bg-neutral-50 flex items-center justify-center p-4">
        <div className="text-sm">
          Please <a href="/admin" className="text-blue-600 underline">sign in</a> first.
        </div>
      </div>
    );
  }
  return <Dashboard password={pw} />;
}

function Dashboard({ password }: { password: string }) {
  const list     = useServerFn(adminListReviews);
  const create   = useServerFn(adminCreateReview);
  const del      = useServerFn(adminDeleteReview);
  const uploadFn = useServerFn(adminUploadProductImage);
  const migrate  = useServerFn(adminMigrateLegacyReviewImages);

  const [reviews, setReviews]   = useState<ReviewRow[] | null>(null);
  const [error, setError]       = useState<string | null>(null);
  const [files, setFiles]       = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [migrating, setMigrating] = useState(false);
  const [migrateMsg, setMigrateMsg] = useState<string | null>(null);

  async function refresh() {
    try {
      const res = await list({ data: { password } });
      setReviews(res.reviews);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    }
  }

  useEffect(() => { void refresh(); /* eslint-disable-next-line */ }, []);

  // Any review still storing its photo as an inline base64 data: URI —
  // those bloat every homepage load since the whole image ships inline in
  // the JSON response instead of as a separate, cacheable file.
  const legacyCount = reviews?.filter((r) => r.image_url.startsWith("data:")).length ?? 0;

  async function onUpload(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (files.length === 0) { setError("Choose at least one image"); return; }
    const tooBig = files.find((f) => f.size > MAX_BYTES);
    if (tooBig) { setError(`"${tooBig.name}" is over 20MB`); return; }
    setUploading(true);
    setProgress({ done: 0, total: files.length });
    try {
      let i = 0;
      for (const f of files) {
        const { blob, contentType } = await prepareImageForUpload(f);
        const b64 = await blobToBase64(blob);
        const { url } = await uploadFn({
          data: { password, filename: f.name, contentType, dataBase64: b64 },
        });
        await create({ data: { password, image_url: url } });
        i += 1;
        setProgress({ done: i, total: files.length });
      }
      setFiles([]);
      const input = document.getElementById("review-file") as HTMLInputElement | null;
      if (input) input.value = "";
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      setProgress(null);
    }
  }

  async function onDelete(id: string) {
    if (!confirm("Delete this review?")) return;
    try {
      await del({ data: { password, id } });
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  }

  async function onMigrateLegacy() {
    setMigrating(true);
    setMigrateMsg(null);
    try {
      const res = await migrate({ data: { password } });
      setMigrateMsg(
        res.failures.length
          ? `Moved ${res.migrated} image(s) to storage. ${res.failures.length} failed — see console.`
          : `Moved ${res.migrated} image(s) to storage. All good.`,
      );
      if (res.failures.length) console.error("Legacy review image migration failures:", res.failures);
      await refresh();
    } catch (err) {
      setMigrateMsg(err instanceof Error ? err.message : "Migration failed");
    } finally {
      setMigrating(false);
    }
  }

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900">
      <header className="border-b border-neutral-200 bg-white">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center gap-3">
          <div className="font-semibold">So Fetch Admin</div>
          <a href="/admin" className="text-sm text-blue-600 underline">Orders</a>
          <a href="/admin/products" className="text-sm text-blue-600 underline">Products</a>
          <a href="/admin/collections" className="text-sm text-blue-600 underline">Collections</a>
          <span className="text-sm font-semibold">Reviews</span>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        {error && <div className="text-sm text-red-600">{error}</div>}

        {legacyCount > 0 && (
          <section className="bg-amber-50 border border-amber-200 rounded-lg p-4">
            <h2 className="font-semibold mb-1">
              {legacyCount} review photo{legacyCount === 1 ? "" : "s"} still stored inline
            </h2>
            <p className="text-xs text-neutral-600 mb-3">
              These were uploaded before photos were moved to Storage — they're
              embedded directly as base64 in every homepage load, which slows
              the page down for everyone. This moves them to Storage and
              swaps in a normal (small, cacheable) image URL. Safe to run
              anytime; already-migrated reviews are skipped.
            </p>
            <button
              onClick={onMigrateLegacy}
              disabled={migrating}
              className="bg-amber-600 text-white rounded px-4 py-2 text-sm font-medium disabled:opacity-50"
            >
              {migrating ? "Optimizing…" : `Optimize ${legacyCount} image${legacyCount === 1 ? "" : "s"}`}
            </button>
            {migrateMsg && <div className="mt-2 text-xs text-neutral-700">{migrateMsg}</div>}
          </section>
        )}

        <section className="bg-white border border-neutral-200 rounded-lg p-4">
          <h2 className="font-semibold mb-1">Upload customer photo / screenshot</h2>
          <p className="text-xs text-neutral-500 mb-3">
            Appears in the homepage gallery. JPG/PNG — large photos are
            automatically resized and compressed before upload.
          </p>
          <form onSubmit={onUpload} className="space-y-3">
            <input
              id="review-file"
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
              className="block text-sm"
            />
            {files.length > 0 && (
              <div className="text-xs text-neutral-500">{files.length} file(s) selected</div>
            )}
            <button
              type="submit"
              disabled={uploading || files.length === 0}
              className="bg-neutral-900 text-white rounded px-4 py-2 text-sm font-medium disabled:opacity-50"
            >
              {uploading
                ? progress
                  ? `Uploading ${progress.done}/${progress.total}…`
                  : "Uploading…"
                : files.length > 1
                  ? `Add ${files.length} reviews`
                  : "Add review"}
            </button>
          </form>
        </section>

        <section>
          <h2 className="font-semibold mb-3">All reviews ({reviews?.length ?? 0})</h2>
          {reviews === null && <div className="text-sm text-neutral-500">Loading…</div>}
          {reviews?.length === 0 && (
            <div className="text-sm text-neutral-500">No reviews yet — upload one above.</div>
          )}
          {reviews && reviews.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {reviews.map((r) => (
                <div key={r.id} className="bg-white border border-neutral-200 rounded-lg overflow-hidden">
                  <img src={r.image_url} alt="customer review" className="w-full h-48 object-cover" />
                  <div className="p-3">
                    <button onClick={() => onDelete(r.id)} className="text-xs text-red-600 hover:underline">
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
