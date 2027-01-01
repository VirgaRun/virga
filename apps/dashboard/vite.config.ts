import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  server: {
    // `pnpm --filter @virga/dashboard dev` talks to a local platform Worker.
    proxy: { "/v1": "http://localhost:8787" },
  },
});
