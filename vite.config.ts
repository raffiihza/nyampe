import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/** Builds the page into dist/. Wrangler then serves that folder next to the Worker (see "assets" in wrangler.jsonc). */
export default defineConfig({
  plugins: [react()],
  // The page's security policy only allows files from this site, so nothing may be tucked into the CSS as data.
  build: { assetsInlineLimit: 0 },
});
