import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig(({ mode }) => {
  const native = mode === "native" || process.env.CAPACITOR === "1";

  return {
    // GitHub Pages project site: https://fadbyte.github.io/charge-log/
    // Native Capacitor builds load files from the app bundle, so paths stay relative.
    base: native ? "./" : "/charge-log/",
    preview: {
      host: "0.0.0.0",
      port: 4173,
      allowedHosts: true,
    },
    build: native ? { outDir: "dist-native" } : undefined,
    plugins: [
      react(),
      ...(native
        ? []
        : [
            VitePWA({
              registerType: "autoUpdate",
              // Registration lives in src/swUpdate.ts so iOS can check for a new worker
              // on launch and reload once, without the plugin's unguarded reload.
              injectRegister: false,
              includeAssets: ["favicon.svg", "icon-192.png", "icon-512.png", "apple-touch-icon.png"],
              manifest: {
                name: "Charge Log",
                short_name: "Charge Log",
                description: "A simple log of EV charging spend.",
                start_url: "/charge-log/",
                scope: "/charge-log/",
                display: "standalone",
                background_color: "#FFFFFF",
                theme_color: "#FFFFFF",
                icons: [
                  { src: "icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
                  { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
                  { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
                ],
              },
              workbox: {
                cacheId: "charge-log-v19",
                skipWaiting: true,
                clientsClaim: true,
                cleanupOutdatedCaches: true,
                globPatterns: ["**/*.{js,css,html,svg,png,webp,ico,webmanifest,woff,woff2}"],
                globIgnores: ["cars/*.webp"],
                navigateFallback: "/charge-log/index.html",
                navigateFallbackAllowlist: [/^\/charge-log\/?/],
                navigateFallbackDenylist: [/\/(privacy|support)\.html$/],
                runtimeCaching: [
                  {
                    urlPattern: /^https:\/\/cdn\.jsdelivr\.net\/.*/i,
                    handler: "CacheFirst",
                    options: {
                      cacheName: "cdn-ocr-v2",
                      expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 30 },
                      cacheableResponse: { statuses: [0, 200] },
                    },
                  },
                  {
                    urlPattern: /\/cars\/[^/]+\.webp$/i,
                    handler: "CacheFirst",
                    options: {
                      cacheName: "charge-log-v19-cars",
                      expiration: { maxEntries: 40, maxAgeSeconds: 60 * 60 * 24 * 365 },
                      cacheableResponse: { statuses: [0, 200] },
                    },
                  },
                ],
              },
            }),
          ]),
    ],
  };
});
