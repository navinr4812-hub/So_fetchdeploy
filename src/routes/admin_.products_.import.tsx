import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import Papa, { type ParseResult } from "papaparse";
import {
  adminPreviewProductImport,
  adminCommitProductImport,
  IMPORT_FIELDS,
  REQUIRED_IMPORT_FIELDS,
  type ImportField,
  type ImportResult,
  type ImportRowAction,
} from "@/lib/admin-products-import.functions";
import { adminLogin } from "@/lib/admin.functions";

export const Route = createFileRoute("/admin_/products_/import")({
  head: () => ({
    meta: [{ title: "Import Products — Admin" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  component: ProductImportPage,
  errorComponent: ({ error }) => (
    <div className="p-6 text-sm text-red-600">Error: {error.message}</div>
  ),
  notFoundComponent: () => <div className="p-6">Not found</div>,
});

const PW_KEY = "sofetch_admin_pw";
const MAX_FILE_ROWS = 5000;
const MAX_PREVIEW_ROWS = 500;

function ProductImportPage() {
  const [pw, setPw] = useState<string | null>(null);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = sessionStorage.getItem(PW_KEY);
    if (saved) setPw(saved);
  }, []);
  if (!pw)
    return (
      <Login
        onAuth={(p) => {
          sessionStorage.setItem(PW_KEY, p);
          setPw(p);
        }}
      />
    );
  return (
    <ImportWizard
      password={pw}
      onLogout={() => {
        sessionStorage.removeItem(PW_KEY);
        setPw(null);
      }}
    />
  );
}

function Login({ onAuth }: { onAuth: (pw: string) => void }) {
  const login = useServerFn(adminLogin);
  const [val, setVal] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setLoading(true);
    try {
      await login({ data: { password: val } });
      onAuth(val);
    } catch {
      setErr("Incorrect password");
    } finally {
      setLoading(false);
    }
  }
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-sm flex-col justify-center p-6">
      <h1 className="mb-4 text-xl font-semibold">Admin sign in</h1>
      <form onSubmit={submit} className="space-y-3">
        <input
          type="password"
          autoFocus
          value={val}
          onChange={(e) => setVal(e.target.value)}
          placeholder="Password"
          className="w-full rounded-md border px-3 py-2 text-sm"
        />
        {err && <div className="text-sm text-red-600">{err}</div>}
        <button
          disabled={loading || !val}
          className="w-full rounded-md bg-charcoal px-3 py-2 text-sm font-medium text-cream disabled:opacity-50"
        >
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}

// ── CSV helpers ───────────────────────────────────────────────────────────────

function downloadCsv(filename: string, headers: string[], rows: string[][]) {
  const csv = [headers, ...rows]
    .map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function downloadTemplate() {
  downloadCsv(
    "sofetch-product-import-template.csv",
    [...IMPORT_FIELDS],
    [
      [
        "BQ-BLUSH-001",
        "Blush Rose Keepsake",
        "blush-rose-keepsake",
        "bouquets",
        "1299.00",
        "A timeless single rose, crocheted by hand and built to last for years.",
        "Looks like the rose you'd pick, except it never wilts.|Sits softly on a desk, no vase needed.",
        "Anniversary|Just because|Birthday",
        "bestseller, rose, anniversary",
        "Best Sellers, Anniversary Gifts",
        "true",
        "25",
      ],
      [
        "PL-BEAR-001",
        "Honey the Bear",
        "",
        "plushies",
        "1199",
        "A soft, hand-stitched bear that sits up on its own.",
        "The kind of soft you can't put down.",
        "Birthday|Just because",
        "plushie, birthday",
        "Plushies",
        "false",
        "40",
      ],
    ],
  );
}

const HEADER_ALIASES: Record<ImportField, string[]> = {
  SKU: ["sku", "product sku", "item sku", "item code", "code"],
  "Product Name": ["product name", "name", "title", "product title"],
  Slug: ["slug", "url slug", "handle"],
  Category: ["category", "product category", "type"],
  Price: ["price", "price inr", "price rs", "mrp", "selling price", "amount"],
  Description: ["description", "product description", "details", "desc"],
  "Why They'll Love It": [
    "why theyll love it",
    "why they will love it",
    "why they'll love it",
    "highlights",
    "love it",
  ],
  "Perfect For": ["perfect for", "occasion", "occasions", "good for"],
  Tags: ["tags", "tag"],
  Collections: ["collections", "collection"],
  Featured: ["featured", "is featured", "feature"],
  "Stock Quantity": ["stock quantity", "stock", "quantity", "qty", "inventory", "in stock"],
};

function normalizeHeader(h: string) {
  return h
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function suggestMapping(headers: string[]): Partial<Record<ImportField, string>> {
  const normalized = headers.map((h) => ({ original: h, norm: normalizeHeader(h) }));
  const mapping: Partial<Record<ImportField, string>> = {};
  for (const field of IMPORT_FIELDS) {
    const aliases = [normalizeHeader(field), ...HEADER_ALIASES[field]];
    const match = normalized.find((h) => aliases.includes(h.norm));
    if (match) mapping[field] = match.original;
  }
  return mapping;
}

function buildMappedRows(
  rawRows: Record<string, string>[],
  mapping: Partial<Record<ImportField, string>>,
): Record<ImportField, string>[] {
  return rawRows.map((row) => {
    const out = {} as Record<ImportField, string>;
    for (const field of IMPORT_FIELDS) {
      const col = mapping[field];
      out[field] = col ? (row[col] ?? "") : "";
    }
    return out;
  });
}

function formatINR(paise: number) {
  return "₹" + (paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

// ── Wizard ────────────────────────────────────────────────────────────────────

type Step = "upload" | "map" | "preview" | "done";
const STEPS: { key: Step; label: string }[] = [
  { key: "upload", label: "Upload" },
  { key: "map", label: "Map columns" },
  { key: "preview", label: "Preview" },
  { key: "done", label: "Done" },
];

function ImportWizard({ password, onLogout }: { password: string; onLogout: () => void }) {
  const previewFn = useServerFn(adminPreviewProductImport);
  const commitFn = useServerFn(adminCommitProductImport);

  const [step, setStep] = useState<Step>("upload");
  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = useState<Partial<Record<ImportField, string>>>({});
  const [mappedRows, setMappedRows] = useState<Record<ImportField, string>[]>([]);
  const [previewData, setPreviewData] = useState<ImportResult | null>(null);
  const [commitData, setCommitData] = useState<ImportResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleFile(file: File) {
    setError(null);
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results: ParseResult<Record<string, string>>) => {
        const fields = (results.meta.fields ?? []).filter(Boolean);
        if (fields.length === 0) {
          setError("Couldn't find any columns — make sure the first row has headers.");
          return;
        }
        if (results.data.length === 0) {
          setError("This file doesn't have any product rows.");
          return;
        }
        if (results.data.length > MAX_FILE_ROWS) {
          setError(
            `This file has ${results.data.length.toLocaleString()} rows. The importer supports up to ` +
              `${MAX_FILE_ROWS.toLocaleString()} rows per file — please split it up.`,
          );
          return;
        }
        setFileName(file.name);
        setHeaders(fields);
        setRawRows(results.data);
        setMapping(suggestMapping(fields));
        setStep("map");
      },
      error: (err: Error) => setError(`Couldn't read this file: ${err.message}`),
    });
  }

  const canContinueFromMap = REQUIRED_IMPORT_FIELDS.every((f) => Boolean(mapping[f]));

  async function runPreview() {
    setError(null);
    setLoading(true);
    try {
      const rows = buildMappedRows(rawRows, mapping);
      const res = await previewFn({ data: { password, rows } });
      setMappedRows(rows);
      setPreviewData(res);
      setStep("preview");
    } catch (e) {
      if ((e as Error).message === "Unauthorized") onLogout();
      else setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function runCommit() {
    setError(null);
    setLoading(true);
    try {
      const res = await commitFn({ data: { password, rows: mappedRows } });
      setCommitData(res);
      setStep("done");
    } catch (e) {
      if ((e as Error).message === "Unauthorized") onLogout();
      else setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  function reset() {
    setStep("upload");
    setFileName("");
    setHeaders([]);
    setRawRows([]);
    setMapping({});
    setMappedRows([]);
    setPreviewData(null);
    setCommitData(null);
    setError(null);
  }

  function downloadFailedRows() {
    if (!commitData) return;
    const failed = commitData.rows.filter((r) => r.action === "failed");
    if (failed.length === 0) return;
    downloadCsv(
      "sofetch-import-failed-rows.csv",
      ["Row #", "SKU", "Product Name", "Errors"],
      failed.map((r) => [String(r.rowNumber), r.sku, r.name, r.errors.join("; ")]),
    );
  }

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-semibold">Import products</h1>
          <Link to="/admin/products" className="text-sm text-blue-600 underline">
            Products
          </Link>
          <Link to="/admin" className="text-sm text-blue-600 underline">
            Orders
          </Link>
        </div>
        <button onClick={onLogout} className="text-xs text-gray-500 underline">
          Sign out
        </button>
      </div>

      <Stepper step={step} />

      {step === "upload" && (
        <UploadStep onFile={handleFile} onTemplate={downloadTemplate} error={error} />
      )}

      {step === "map" && (
        <MapStep
          fileName={fileName}
          headers={headers}
          rowCount={rawRows.length}
          sample={rawRows[0] ?? {}}
          mapping={mapping}
          setMapping={setMapping}
          canContinue={canContinueFromMap}
          loading={loading}
          error={error}
          onBack={() => setStep("upload")}
          onContinue={runPreview}
        />
      )}

      {step === "preview" && previewData && (
        <PreviewStep
          data={previewData}
          loading={loading}
          error={error}
          onBack={() => setStep("map")}
          onConfirm={runCommit}
        />
      )}

      {step === "done" && commitData && (
        <DoneStep data={commitData} onReset={reset} onDownloadFailed={downloadFailedRows} />
      )}
    </div>
  );
}

function Stepper({ step }: { step: Step }) {
  const idx = STEPS.findIndex((s) => s.key === step);
  return (
    <div className="mb-6 flex flex-wrap items-center gap-2 text-sm">
      {STEPS.map((s, i) => (
        <div key={s.key} className="flex items-center gap-2">
          <div
            className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${
              i < idx
                ? "bg-charcoal text-cream"
                : i === idx
                  ? "border-2 border-charcoal font-semibold"
                  : "border text-gray-400"
            }`}
          >
            {i + 1}
          </div>
          <span className={i === idx ? "font-medium" : "text-gray-400"}>{s.label}</span>
          {i < STEPS.length - 1 && <div className="mx-1 h-px w-6 bg-gray-200" />}
        </div>
      ))}
    </div>
  );
}

function UploadStep({
  onFile,
  onTemplate,
  error,
}: {
  onFile: (file: File) => void;
  onTemplate: () => void;
  error: string | null;
}) {
  const [dragOver, setDragOver] = useState(false);
  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          const file = e.dataTransfer.files?.[0];
          if (file) onFile(file);
        }}
        className={`flex flex-col items-center justify-center rounded-md border-2 border-dashed p-10 text-center ${
          dragOver ? "border-charcoal bg-gray-50" : "border-gray-300"
        }`}
      >
        <p className="mb-1 text-sm font-medium">Drag & drop a CSV file here</p>
        <p className="mb-3 text-xs text-gray-500">or</p>
        <label className="cursor-pointer rounded-md bg-charcoal px-3 py-1.5 text-sm font-medium text-cream">
          Choose file
          <input
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onFile(file);
              e.target.value = "";
            }}
          />
        </label>
      </div>

      {error && (
        <div className="rounded border border-red-300 bg-red-50 p-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="rounded-md border bg-gray-50 p-4 text-sm">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="font-medium">New to this importer?</span>
          <button
            onClick={onTemplate}
            className="shrink-0 rounded border bg-white px-2 py-1 text-xs"
          >
            Download CSV template
          </button>
        </div>
        <ul className="list-disc space-y-1 pl-5 text-xs text-gray-600">
          <li>
            The first row should be column headers — you'll match them to product fields next.
          </li>
          <li>
            For <strong>Why They'll Love It</strong> and <strong>Perfect For</strong>, separate
            multiple items with a pipe (<code className="rounded bg-white px-1">|</code>) or a new
            line.
          </li>
          <li>
            For <strong>Tags</strong> and <strong>Collections</strong>, separate multiple values
            with a comma.
          </li>
          <li>Price is in ₹ rupees, e.g. 499 or 499.00.</li>
          <li>
            <strong>SKU</strong> is required on every row and is used to detect updates — a SKU that
            already exists updates that product; a SKU repeated within the file is skipped.
          </li>
        </ul>
      </div>
    </div>
  );
}

function MapStep({
  fileName,
  headers,
  rowCount,
  sample,
  mapping,
  setMapping,
  canContinue,
  loading,
  error,
  onBack,
  onContinue,
}: {
  fileName: string;
  headers: string[];
  rowCount: number;
  sample: Record<string, string>;
  mapping: Partial<Record<ImportField, string>>;
  setMapping: React.Dispatch<React.SetStateAction<Partial<Record<ImportField, string>>>>;
  canContinue: boolean;
  loading: boolean;
  error: string | null;
  onBack: () => void;
  onContinue: () => void;
}) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-600">
        <span className="font-medium">{fileName}</span> — {rowCount.toLocaleString()} row
        {rowCount === 1 ? "" : "s"} detected. Match each product field to a column from your file.
      </p>

      <div className="overflow-hidden rounded-md border">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
            <tr>
              <th className="px-3 py-2">Product field</th>
              <th className="px-3 py-2">CSV column</th>
              <th className="px-3 py-2">Sample value</th>
            </tr>
          </thead>
          <tbody>
            {IMPORT_FIELDS.map((field) => {
              const col = mapping[field];
              const required = REQUIRED_IMPORT_FIELDS.includes(field);
              return (
                <tr key={field} className="border-t">
                  <td className="px-3 py-2 font-medium">
                    {field}
                    {required && <span className="ml-1 text-red-500">*</span>}
                  </td>
                  <td className="px-3 py-2">
                    <select
                      value={col ?? ""}
                      onChange={(e) =>
                        setMapping((m) => ({ ...m, [field]: e.target.value || undefined }))
                      }
                      className="rounded border px-2 py-1 text-sm"
                    >
                      <option value="">— Don't import —</option>
                      {headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="max-w-[240px] truncate px-3 py-2 text-xs text-gray-500">
                    {col ? sample[col] || <span className="italic text-gray-300">empty</span> : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {error && (
        <div className="rounded border border-red-300 bg-red-50 p-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="flex items-center justify-between">
        <button onClick={onBack} className="rounded border px-3 py-1.5 text-sm">
          Back
        </button>
        <div className="flex items-center gap-2">
          {!canContinue && (
            <span className="text-xs text-gray-500">
              Map SKU, Product Name, and Price to continue
            </span>
          )}
          <button
            onClick={onContinue}
            disabled={!canContinue || loading}
            className="rounded-md bg-charcoal px-3 py-1.5 text-sm font-medium text-cream disabled:opacity-50"
          >
            {loading ? "Validating…" : "Validate & preview"}
          </button>
        </div>
      </div>
    </div>
  );
}

function ActionBadge({ action }: { action: ImportRowAction }) {
  const map: Record<ImportRowAction, string> = {
    create: "bg-green-100 text-green-700",
    update: "bg-blue-100 text-blue-700",
    failed: "bg-red-100 text-red-700",
  };
  const label: Record<ImportRowAction, string> = {
    create: "Create",
    update: "Update",
    failed: "Failed",
  };
  return (
    <span className={`rounded px-2 py-0.5 text-xs font-medium ${map[action]}`}>
      {label[action]}
    </span>
  );
}

function SummaryCard({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div className="rounded-md border px-3 py-2">
      <div className={`text-xl font-semibold ${tone ?? ""}`}>{value.toLocaleString()}</div>
      <div className="text-xs text-gray-500">{label}</div>
    </div>
  );
}

function PreviewStep({
  data,
  loading,
  error,
  onBack,
  onConfirm,
}: {
  data: ImportResult;
  loading: boolean;
  error: string | null;
  onBack: () => void;
  onConfirm: () => void;
}) {
  const { summary, rows } = data;
  const shown = rows.slice(0, MAX_PREVIEW_ROWS);
  const canImport = summary.created + summary.updated > 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <SummaryCard label="Will create" value={summary.created} tone="text-green-700" />
        <SummaryCard label="Will update" value={summary.updated} tone="text-blue-700" />
        <SummaryCard label="Will fail" value={summary.failed} tone="text-red-700" />
        <SummaryCard label="Total rows" value={summary.total} />
      </div>

      {summary.duplicateInFile > 0 && (
        <div className="rounded border border-amber-300 bg-amber-50 p-2 text-sm text-amber-800">
          {summary.duplicateInFile} row{summary.duplicateInFile === 1 ? "" : "s"}{" "}
          {summary.duplicateInFile === 1 ? "reuses" : "reuse"} a SKU already used earlier in this
          file and will be skipped.
        </div>
      )}
      {summary.newCollections.length > 0 && (
        <div className="rounded border border-blue-200 bg-blue-50 p-2 text-sm text-blue-800">
          New collection{summary.newCollections.length === 1 ? "" : "s"} will be created:{" "}
          {summary.newCollections.join(", ")}
        </div>
      )}

      <div className="max-h-[480px] overflow-auto rounded-md border">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-gray-50 text-left text-xs uppercase text-gray-500">
            <tr>
              <th className="px-3 py-2">Row</th>
              <th className="px-3 py-2">Action</th>
              <th className="px-3 py-2">SKU</th>
              <th className="px-3 py-2">Name</th>
              <th className="px-3 py-2">Price</th>
              <th className="px-3 py-2">Category</th>
              <th className="px-3 py-2">Stock</th>
              <th className="px-3 py-2">Collections</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.rowNumber} className="border-t align-top">
                <td className="px-3 py-2 text-gray-400">{r.rowNumber}</td>
                <td className="px-3 py-2">
                  <ActionBadge action={r.action} />
                </td>
                <td className="px-3 py-2">{r.sku || "—"}</td>
                <td className="px-3 py-2">
                  <div>{r.name || "—"}</div>
                  {r.errors.length > 0 && (
                    <div className="mt-0.5 text-xs text-red-600">{r.errors.join("; ")}</div>
                  )}
                  {r.warnings.length > 0 && (
                    <div className="mt-0.5 text-xs text-amber-600">{r.warnings.join("; ")}</div>
                  )}
                </td>
                <td className="px-3 py-2">{formatINR(r.price)}</td>
                <td className="px-3 py-2">{r.category || "—"}</td>
                <td className="px-3 py-2">{r.stock_quantity}</td>
                <td className="px-3 py-2">
                  {r.collections.length > 0 ? r.collections.join(", ") : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > MAX_PREVIEW_ROWS && (
        <p className="text-xs text-gray-500">
          Showing the first {MAX_PREVIEW_ROWS} of {rows.length.toLocaleString()} rows — all rows
          will be processed on import.
        </p>
      )}

      {error && (
        <div className="rounded border border-red-300 bg-red-50 p-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          disabled={loading}
          className="rounded border px-3 py-1.5 text-sm disabled:opacity-50"
        >
          Back to mapping
        </button>
        <button
          onClick={onConfirm}
          disabled={!canImport || loading}
          className="rounded-md bg-charcoal px-3 py-1.5 text-sm font-medium text-cream disabled:opacity-50"
        >
          {loading
            ? "Importing…"
            : `Confirm import (${(summary.created + summary.updated).toLocaleString()})`}
        </button>
      </div>
    </div>
  );
}

function DoneStep({
  data,
  onReset,
  onDownloadFailed,
}: {
  data: ImportResult;
  onReset: () => void;
  onDownloadFailed: () => void;
}) {
  const { summary } = data;
  return (
    <div className="space-y-4">
      <div className="rounded-md border bg-gray-50 p-6 text-center">
        <p className="text-lg font-semibold">Import complete</p>
        <p className="mt-1 text-sm text-gray-600">
          {summary.created} created · {summary.updated} updated · {summary.failed} failed
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <SummaryCard label="Created" value={summary.created} tone="text-green-700" />
        <SummaryCard label="Updated" value={summary.updated} tone="text-blue-700" />
        <SummaryCard label="Failed" value={summary.failed} tone="text-red-700" />
      </div>

      {summary.failed > 0 && (
        <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <p className="mb-2">
            {summary.failed} row{summary.failed === 1 ? "" : "s"} couldn't be imported. Download the
            list, fix the issues, and re-upload just those rows.
          </p>
          <button onClick={onDownloadFailed} className="rounded border bg-white px-2 py-1 text-xs">
            Download failed rows (CSV)
          </button>
        </div>
      )}

      <div className="flex items-center gap-2">
        <button onClick={onReset} className="rounded border px-3 py-1.5 text-sm">
          Import another file
        </button>
        <Link
          to="/admin/products"
          className="rounded-md bg-charcoal px-3 py-1.5 text-sm font-medium text-cream"
        >
          Go to Products
        </Link>
      </div>
    </div>
  );
}
