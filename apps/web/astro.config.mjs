import { defineConfig } from "astro/config";

// A fully static site: it is deployed with `virga deploy`, like any other
// project on the platform.
export default defineConfig({
  output: "static",
  trailingSlash: "always",
});
