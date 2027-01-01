import { defineConfig } from "astro/config";

// A fully static site: it is deployed with `virga deploy`, like any other
// project on the platform.
export default defineConfig({
  site: "https://virga.run",
  output: "static",
  trailingSlash: "always",
});
