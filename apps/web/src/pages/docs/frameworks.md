---

layout: ../../layouts/Docs.astro
title: Frameworks
description: The frameworks Virga recognises, and where it finds their built sites.
---

Virga recognises the framework a project is built with and uploads the directory its build writes. You do not configure anything:

```sh
virga build     # your build script, with your package manager
virga           # a preview; add --prod for production
```

Virga serves static files today. A framework that can also run on a server needs its static mode, and the table says how to switch it on. Server-side rendering and functions are on the [roadmap](/docs/roadmap/).

| Framework        | Name in `framework` | Uploads                                     | To get a static build                                                                      |
| ---------------- | ------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Next.js          | `nextjs`            | `out`                                       | Set `output: "export"` in next.config, which makes `next build` write the `out` directory. |
| Astro            | `astro`             | `dist`                                      |                                                                                            |
| SvelteKit        | `sveltekit-1`       | `build`                                     | Use @sveltejs/adapter-static, which writes the `build` directory.                          |
| Nuxt             | `nuxtjs`            | `.output/public` or `dist`                  | Build with `nuxt generate`.                                                                |
| Gatsby           | `gatsby`            | `public`                                    |                                                                                            |
| Docusaurus       | `docusaurus-2`      | `build`                                     |                                                                                            |
| VitePress        | `vitepress`         | `.vitepress/dist` or `docs/.vitepress/dist` |                                                                                            |
| VuePress         | `vuepress`          | `.vuepress/dist` or `docs/.vuepress/dist`   |                                                                                            |
| Eleventy         | `eleventy`          | `_site`                                     |                                                                                            |
| Remix            | `remix`             | `build/client`                              | Use Remix's SPA mode.                                                                      |
| React Router     | `react-router`      | `build/client`                              | Set `ssr: false` in react-router.config.                                                   |
| SolidStart       | `solidstart-1`      | `.output/public`                            | Use the static preset.                                                                     |
| Create React App | `create-react-app`  | `build`                                     |                                                                                            |
| Storybook        | `storybook`         | `storybook-static`                          |                                                                                            |
| Parcel           | `parcel`            | `dist`                                      |                                                                                            |
| Vite             | `vite`              | `dist`                                      |                                                                                            |
| Hexo             | `hexo`              | `public`                                    |                                                                                            |
| Hugo             | `hugo`              | `public`                                    |                                                                                            |
| Jekyll           | `jekyll`            | `_site`                                     |                                                                                            |
| MkDocs           | `mkdocs`            | `site`                                      |                                                                                            |
| Zola             | `zola`              | `public`                                    |                                                                                            |

A framework is recognised by a package in your `package.json`, or for Hugo, Jekyll, MkDocs and Zola by their configuration file. Storybook is not detected, because it sits beside another framework; name it to use it.

## When the guess is wrong

Say what you mean in `virga.json` (or `vercel.json`, which is read the same way):

```json
{
  "framework": "vite",
  "outputDirectory": "build/site",
  "buildCommand": "npm run build:site"
}
```

- `outputDirectory` names the directory to upload and always wins.
- `framework` picks a preset by the name in the table. `null` means no framework: the project is treated as a folder of files.
- `buildCommand` is what `virga build` runs.

You can also name the directory on the command line: `virga deploy build/site`.

## A framework that is not listed

Build it as you normally do and name the directory: `virga deploy <dir>`, or set `outputDirectory`. Anything that produces a folder with an `index.html` works.

## What is never uploaded

If the build output is not there, the CLI stops and says which directory it expected, so source code is not published by accident. In every case it skips `node_modules`, files whose names start with a dot, and symbolic links.
