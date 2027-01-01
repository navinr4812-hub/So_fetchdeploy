import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";
import { nitro } from "nitro/vite";

// Standard TanStack Start + Nitro (Cloudflare Workers) config.
// Self-hostable on Cloudflare / Netlify / Vercel — no Lovable-only wrappers.
export default defineConfig({
  plugins: [
    tsConfigPaths(),
    tailwindcss(),
    tanstackStart({
      // Use our SSR error-wrapping entry at src/server.ts
      server: { entry: "./src/server.ts" },
      // Route code-splitting is on by default in current @tanstack/react-start.
    }),

    viteReact(),
    nitro({
      preset: process.env.NITRO_PRESET ?? "cloudflare_module",
      compatibilityDate: "2025-06-01",
      handlers: [
        { route: "/api/razorpay-webhook", method: "POST", handler: "./src/lib/razorpay-webhook.endpoint.ts" },
      ],
    }),
  ],
  resolve: {
    dedupe: ["react", "react-dom", "@tanstack/react-router", "@tanstack/react-start"],
  },
  server: {
    host: true,
    port: Number(process.env.PORT) || 5173,
  },
});
