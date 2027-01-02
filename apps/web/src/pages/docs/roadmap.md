---

layout: ../../layouts/Docs.astro
title: Roadmap
description: What Virga does now and the order in which the rest is planned.
---

The goal is the everyday Vercel workflow as open-source software on Cloudflare. That is a large surface, so it is built in phases, ordered by how often people use each feature. Nothing below the first phase is available yet.

## 1. Foundations (now)

- One Worker holding the dashboard, API and deployment router
- Static deployments from the CLI, with preview and production URLs
- GitHub sign-in, teams, access tokens
- Promote and roll back to any earlier deployment
- This website and these docs

## 2. The deploy loop

- GitHub App: a preview deployment for every pull request, production on merge
- Builds on GitHub Actions first, then Cloudflare Containers
- Environment variables inside builds and functions (storing and fetching them works today), build and runtime logs

## 3. Frameworks

- Next.js through OpenNext
- Astro, SvelteKit, React Router and Nuxt
- Reading `vercel.json`, to make moving over easy

## 4. Edge features

- Custom domains with automatic certificates
- Incremental regeneration and cache purging
- Image optimisation, cron jobs, middleware
- [Password-protected previews](/docs/password-protection/) (works today); a bypass for automated checks, and a limit on password attempts

## 5. Platform

- Team roles and invitations
- Web analytics and speed insights
- Log drains
- Storage add-ons built on KV, R2, D1 and Hyperdrive
- Feature flags, firewall rules, AI gateway

## 6. Virga Cloud

A hosted Virga for people who would rather not run it themselves, priced close to what Cloudflare charges for the underlying usage.

## Known gaps

Some Vercel features have no clean Cloudflare equivalent, such as long-running functions with the full Node.js API. Those will be documented as gaps rather than imitated badly.
