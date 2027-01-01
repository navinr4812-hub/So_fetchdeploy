// Mirror Nitro's `.output/` to the legacy `dist/` layout some hosting
// pipelines (incl. Lovable's dist-check) verify after build:
//   dist/client/        <- static assets (from .output/public)
//   dist/server/server.js  <- worker entry (from .output/server/index.mjs)
// Self-hosted Cloudflare Workers deploys still use `.output/` directly.
import { cp, rm, mkdir, copyFile, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";

const root = resolve(process.cwd());
const outPublic = resolve(root, ".output/public");
const outServer = resolve(root, ".output/server");
const distClient = resolve(root, "dist/client");
const distServer = resolve(root, "dist/server");

async function exists(p) {
  try { await stat(p); return true; } catch { return false; }
}

if (!(await exists(outServer))) {
  console.error("[mirror-dist] .output/server not found — did vite build run?");
  process.exit(1);
}

await rm(resolve(root, "dist"), { recursive: true, force: true });
await mkdir(distClient, { recursive: true });
await mkdir(distServer, { recursive: true });

if (await exists(outPublic)) {
  await cp(outPublic, distClient, { recursive: true });
}
// Copy entire server bundle (chunks + libs) so relative imports resolve.
await cp(outServer, distServer, { recursive: true });
// Lovable's dist-check expects `dist/server/server.js`.
await copyFile(resolve(outServer, "index.mjs"), resolve(distServer, "server.js"));

console.log("[mirror-dist] dist/ mirrored from .output/");
