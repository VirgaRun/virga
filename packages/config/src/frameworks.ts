// What Virga knows about the frameworks people build sites with: how to
// recognise one, and where its build puts the files to deploy. The slugs are
// the ones Vercel uses for the `framework` setting, so a vercel.json that
// names one is understood.
//
// Only static output is deployed for now. A preset therefore names the
// directory a framework's *static* build writes, and says so when the
// framework needs a setting to produce one.

export interface FrameworkPreset {
  /** Vercel's name for the framework in `vercel.json`. */
  slug: string;
  name: string;
  /** A package in dependencies or devDependencies that identifies it. */
  packages?: string[];
  /** A file in the project root that identifies it (for tools not installed from npm). */
  files?: string[];
  /** Where the build puts the static files, most likely first. Relative to the project root. */
  output: string[];
  /** Shown when the output is missing and running the build is not the whole answer. */
  hint?: string;
}

// Ordered from the most specific to the most general: a framework built on
// Vite lists before Vite itself.
export const FRAMEWORKS: FrameworkPreset[] = [
  {
    slug: "nextjs",
    name: "Next.js",
    packages: ["next"],
    output: ["out"],
    hint: 'Virga deploys static sites for now: set `output: "export"` in next.config, which makes `next build` write the `out` directory.',
  },
  { slug: "astro", name: "Astro", packages: ["astro"], output: ["dist"] },
  {
    slug: "sveltekit-1",
    name: "SvelteKit",
    packages: ["@sveltejs/kit"],
    output: ["build"],
    hint: "Virga deploys static sites for now: use @sveltejs/adapter-static, which writes the `build` directory.",
  },
  {
    slug: "nuxtjs",
    name: "Nuxt",
    packages: ["nuxt", "nuxt3"],
    output: [".output/public", "dist"],
    hint: "Virga deploys static sites for now: build with `nuxt generate`.",
  },
  { slug: "gatsby", name: "Gatsby", packages: ["gatsby"], output: ["public"] },
  { slug: "docusaurus-2", name: "Docusaurus", packages: ["@docusaurus/core"], output: ["build"] },
  {
    slug: "vitepress",
    name: "VitePress",
    packages: ["vitepress"],
    output: [".vitepress/dist", "docs/.vitepress/dist"],
  },
  {
    slug: "vuepress",
    name: "VuePress",
    packages: ["vuepress"],
    output: [".vuepress/dist", "docs/.vuepress/dist"],
  },
  { slug: "eleventy", name: "Eleventy", packages: ["@11ty/eleventy"], output: ["_site"] },
  {
    slug: "remix",
    name: "Remix",
    packages: ["@remix-run/dev"],
    output: ["build/client"],
    hint: "Virga deploys static sites for now: use Remix's SPA mode.",
  },
  {
    slug: "react-router",
    name: "React Router",
    packages: ["@react-router/dev"],
    output: ["build/client"],
    hint: "Virga deploys static sites for now: set `ssr: false` in react-router.config.",
  },
  {
    slug: "solidstart-1",
    name: "SolidStart",
    packages: ["@solidjs/start"],
    output: [".output/public"],
    hint: "Virga deploys static sites for now: use the static preset.",
  },
  { slug: "create-react-app", name: "Create React App", packages: ["react-scripts"], output: ["build"] },
  { slug: "storybook", name: "Storybook", packages: [], output: ["storybook-static"] },
  { slug: "parcel", name: "Parcel", packages: ["parcel"], output: ["dist"] },
  { slug: "vite", name: "Vite", packages: ["vite"], output: ["dist"] },
  // Hexo also has a _config.yml, so it must come before Jekyll.
  { slug: "hexo", name: "Hexo", packages: ["hexo"], output: ["public"] },
  { slug: "hugo", name: "Hugo", files: ["hugo.toml", "hugo.yaml", "hugo.yml", "hugo.json"], output: ["public"] },
  { slug: "jekyll", name: "Jekyll", files: ["_config.yml", "_config.yaml"], output: ["_site"] },
  { slug: "mkdocs", name: "MkDocs", files: ["mkdocs.yml", "mkdocs.yaml"], output: ["site"] },
  { slug: "zola", name: "Zola", files: ["zola.toml"], output: ["public"] },
];

export function frameworkBySlug(slug: string): FrameworkPreset | undefined {
  return FRAMEWORKS.find((preset) => preset.slug === slug);
}

/**
 * Recognise the framework of a project from the packages it depends on and
 * the files in its root. Returns undefined for a project Virga has no preset
 * for, which is deployed as the directory it is.
 */
export function detectFramework(project: {
  packages: Iterable<string>;
  files: Iterable<string>;
}): FrameworkPreset | undefined {
  const packages = new Set(project.packages);
  const files = new Set(project.files);
  return FRAMEWORKS.find(
    (preset) => preset.packages?.some((name) => packages.has(name)) || preset.files?.some((name) => files.has(name)),
  );
}

/** The command that builds a project, by the lock file its package manager leaves. */
export function defaultBuildCommand(files: Iterable<string>): string {
  const present = new Set(files);
  if (present.has("pnpm-lock.yaml")) return "pnpm run build";
  if (present.has("yarn.lock")) return "yarn run build";
  if (present.has("bun.lock") || present.has("bun.lockb")) return "bun run build";
  return "npm run build";
}
