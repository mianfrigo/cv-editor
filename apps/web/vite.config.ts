import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  // One .env at the repo root; only VITE_* values reach the browser.
  envDir: "../..",
  server: { proxy: { "/api": "http://localhost:3000" } },
  build: {
    rolldownOptions: {
      output: {
        // Libraries apart from the app, so a deploy leaves them cached in the browser. Only what
        // every screen needs ($initial): a library only one screen uses stays with that screen.
        codeSplitting: {
          groups: [
            {
              name: "react",
              test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/,
            },
            { name: "supabase", test: /node_modules[\\/](@supabase|iceberg-js)[\\/]/ },
            { name: "mui", test: /node_modules[\\/](@mui|@emotion|stylis)[\\/]/ },
          ].map((group) => ({ ...group, tags: ["$initial" as const] })),
        },
      },
    },
  },
});
