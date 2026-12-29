<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Instructions

This file provides guidance when working with code in this repository.

**Keep this file current.** When a change makes anything here inaccurate (commands, routes, directories, config flags, patterns, CI steps), update this file in the same change. Remove anything that no longer applies rather than leaving it stale.

## Project Overview

GIF search UI (gifs.run) powered by the Klipy API. Built with Next.js 16 App Router, React 19, TypeScript, and Tailwind CSS 4.

## Commands

- **Package manager:** pnpm (v11, enforced via packageManager field)
- **Dev server:** `pnpm dev` (HTTPS on localhost:3000)
- **Build:** `pnpm build` (runs type generation then Next.js build)
- **All checks:** `pnpm check` (types + lint + format)
- **Type check:** `pnpm types:check`
- **Generate route types:** `pnpm types:gen` (must run before type checking)
- **Lint:** `pnpm lint:check` / `pnpm lint:fix`
- **Format:** `pnpm format:check` / `pnpm format:fix`
- **Browser tests (E2E):** `pnpm test:browser` (builds first, then runs Playwright)
- **Browser tests (no build):** `pnpm test:browser:ci`
- **Browser tests (UI mode):** `pnpm test:browser:ui` (builds first, then opens Playwright's interactive UI mode for debugging)
- **Run single test:** `pnpm --exec playwright test --grep "test name"`
- **Install Playwright browsers:** `pnpm test:browser:install`

## Architecture

### Data Flow

Server Components fetch data → Klipy API (`src/api/klipy.ts`) → transform to internal types → render. Client interactions (infinite scroll, search from client) go through Server Actions (`src/actions/index.ts`) which call the same API layer.

### Key Directories

- `src/app/` — Next.js App Router pages and layouts. Routes: `/` (trending), `/recent` (recently shared), `/search/[searchTerm]` (search results), `/search` (redirects to `/`)
- `src/api/` — Server-side Klipy API client (search, trending, recent, share events)
- `src/actions/` — Server Actions exposing API calls to client components
- `src/components/` — React components; `ui/` contains base shadcn/ui components
- `src/types/` — TypeScript types for internal models (`Gif`) and Klipy API responses
- `src/hooks/` — Custom hooks (intersection observer, search keyboard shortcut)
- `src/test/` — Playwright fixtures/helpers and MSW mock handlers for Klipy API

### Notable Patterns

- **Typed routes** enabled (`typedRoutes: true` in next.config) — route types are generated via `pnpm types:gen`
- **React Compiler** enabled for automatic memoization
- **Cache Components** (`cacheComponents: true`) and **partial prefetching** (`partialPrefetching: true`) enabled in next.config
- **Proxy** (`src/proxy.ts`, Next 16's replacement for middleware) generates a UUID customer ID stored in a secure httpOnly cookie, and redirects paths with a malformed `%` to an encoded version (otherwise Next.js responds with 400)
- **Keyboard accessibility is required:** every interactive element must be reachable and usable with the keyboard alone (Tab/Enter, visible focus). Use real `<button>`/`<a>` elements instead of clickable `<div>`s, and add or extend a keyboard navigation test in the page's `*.spec.ts` for new interactions
- **shadcn/ui** component system with CVA (class-variance-authority) for variants
- **Tailwind CSS 4** with PostCSS plugin, CSS custom properties in oklch color space for theming
- **MSW** (Mock Service Worker) mocks the Klipy API in Playwright E2E tests
- **E2E specs** live next to their pages as `src/app/**/*.spec.ts` and run on Chromium, Firefox and WebKit. `build:test` sets `BROWSER_TEST=true`, which disables server source maps (Playwright can't handle them)

### Klipy API Docs

- `src/types/Klipy.ts` only covers the parts of the API we use. Check the docs before assuming a field, format or parameter doesn't exist: https://docs.klipy.com/gifs-api (all pages are listed in https://docs.klipy.com/llms.txt)
- Add `.md` to a page URL to get the full response schema, e.g. `curl -sL https://docs.klipy.com/gifs-api/gifs-trending-api.md`. The rendered pages collapse it, so fetching them as text leaves it out. The files are large because of inline base64 images, so search them instead of reading them whole
- **Ads are not used.** They are turned off in our Klipy account and there are no plans to enable them, so ignore the ad parts of the docs. `transformGif` relies on every item being a GIF

### Environment Variables

- `KLIPY_API_KEY` — API key for Klipy (required for real data)
- `KLIPY_BASE_URL` — Klipy API endpoint (defaults to `https://api.klipy.com/api/v1`)
- `DEPLOY_ENV` — `production`, `preview`, or `development`

Copy `.env.development` to `.env.local` and fill in missing values for local development.

## CI

GitHub Actions runs on push/PR to master: install → types:gen → types:check → lint:check → format:check → install Playwright browsers → build:test → test:browser:ci. Node 24, pnpm with caching.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
