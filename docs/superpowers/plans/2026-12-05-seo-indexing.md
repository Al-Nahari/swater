# SEO and Indexing Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove internal crawl/render problems, stabilize the Arabic site identity and metadata, and provide repeatable SEO verification for `shadeksa.com`.

**Architecture:** Keep the existing database-driven content model, but add a small pure SEO identity layer that normalizes only known stale aliases and whitespace. Use Next.js configuration for inline optimized images, replace the redirecting Maps iframe with a direct Google Maps search link, and add a fetch-based audit script that validates the deployed public surface.

**Tech Stack:** Next.js 16.3, React 19, TypeScript, Prisma 6, Node.js fetch, JSON-LD, Vercel deployment.

**Spec:** `docs/superpowers/specs/2026-12-05-seo-indexing-design.md`

## Global Constraints

- Preserve the official name: `الظل الراقي للمظلات والسواتر`.
- Do not open or modify third-party `doubleclick.net`, `googleadservices.com`, Google Analytics, or Ahrefs robots policies.
- Preserve custom administrator values; normalize only empty values and documented stale aliases.
- Keep `/admin/` and `/api/` disallowed in the site robots policy.
- Keep public pages server-rendered/indexable with absolute self-referencing canonicals.
- Do not add a Google Maps API key or a new external dependency.
- Do not promise a specific Google ranking position.

## Review Focus

- A custom site/company name must remain unchanged unless it is a known stale alias — covered by pure identity helper tests in Task 1.
- The observed old homepage title must resolve to the canonical Arabic SEO title — covered by Task 1 metadata assertions.
- A malformed/empty description must not produce an empty or whitespace-only snippet — covered by Task 1 normalization assertions.
- An optimized image must return an image content type and `inline` disposition — covered by Task 2 and Task 4 HTTP checks.
- A sitemap URL must never be a redirect, `noindex`, or canonical mismatch — covered by the SEO audit in Task 3.

---

### Task 1: Stabilize site identity and metadata

**Files:**
- Create: `lib/seo-identity.ts`
- Modify: `lib/site-config.ts`
- Modify: `lib/seo.ts`
- Modify: `prisma/seed-lib.ts`
- Modify: `scripts/repair-production.ts`
- Test: `scripts/verify-seo-identity.mjs` (temporary/local verification, removed after the task if redundant with the durable audit)

**Interfaces:**
- Produces `CANONICAL_SITE_NAME`, `CANONICAL_HOME_TITLE`, `STALE_SITE_NAME_ALIASES`, `normalizeBrandName(value)`, `normalizeHomeTitle(value)`, and `normalizeSeoText(value)` from `lib/seo-identity.ts`.
- `getSiteConfig()` uses these helpers for effective display/metadata values without overwriting valid custom settings.
- `webSiteSchema()` exposes the canonical name and the optional short alternate name `الظل الراقي`.

- [ ] **Step 1: Write failing identity checks** for empty values, known live aliases (`خبراء السواتر والمظلات`, `الظل الراقي للمظلات و سواتر`, `مظلات و سواتر`, `مظلات وسواتر`), a valid custom name, the observed stale homepage title, and repeated whitespace.
- [ ] **Step 2: Run the checks and confirm they fail** because the helpers do not exist yet.
- [ ] **Step 3: Implement the pure helpers** in `lib/seo-identity.ts`; return the canonical name/title only for empty or explicitly listed stale values, and collapse repeated whitespace for SEO strings.
- [ ] **Step 4: Apply the helpers** in `getSiteConfig()`, `buildPageMetadata()`, `syncSiteIdentity()`, and the repair script’s stale-name detection. Add `alternateName: 'الظل الراقي'` to the existing `WebSite` JSON-LD node.
- [ ] **Step 5: Run the identity checks and typecheck**; expect all assertions to pass and `npm run typecheck` to exit 0.
- [ ] **Step 6: Commit** `feat(seo): stabilize site identity and metadata`.

### Task 2: Fix renderable images and the external map redirect

**Files:**
- Modify: `next.config.js`
- Modify: `components/Footer.tsx`
- Modify: `next.config.js` CSP `frame-src` list if the map iframe is fully removed

**Interfaces:**
- Next Image optimized responses use `Content-Disposition: inline`.
- Footer exposes a normal external link using `https://www.google.com/maps/search/?api=1&query=...` when an address/city exists, with an accessible Arabic label and `target="_blank"`/`rel="noopener noreferrer"`.

- [ ] **Step 1: Add a focused smoke assertion** that the footer no longer emits the redirecting `maps.google.com/maps?...&output=embed` URL and that the configured image disposition is `inline`.
- [ ] **Step 2: Implement `images.contentDispositionType = 'inline'`** and replace the iframe with a styled, crawl-safe Maps search link; do not change analytics or advertising scripts.
- [ ] **Step 3: Run the focused assertion and a local HTTP check** for one local image and one optimized `/_next/image` response; expect `200`, an image content type, and no `attachment` disposition.
- [ ] **Step 4: Commit** `fix(seo): make images and map rendering crawl-safe`.

### Task 3: Add a repeatable public SEO audit

**Files:**
- Create: `scripts/verify-seo.mjs`
- Modify: `package.json`
- Modify: `README.md`

**Interfaces:**
- Command: `npm run seo:verify`.
- Optional environment variable: `SEO_BASE_URL`, defaulting to `https://www.shadeksa.com`.
- The script fetches robots, sitemap, every sitemap URL, and representative image resources; it exits non-zero for internal failures.

- [ ] **Step 1: Define audit assertions** for robots availability, sitemap availability, sitemap URL count, `200` status, no `noindex`, exact canonical, non-empty title/description/H1, canonical `WebSite` JSON-LD name/url, and image response status/content type/disposition.
- [ ] **Step 2: Run the new command against the current site** and record the expected failures (old metadata, attachment images, or map-related checks) before the implementation is deployed.
- [ ] **Step 3: Implement the audit** with bounded concurrency and clear URL-specific failure output; do not make the audit depend on Search Console credentials.
- [ ] **Step 4: Document the local and production commands** plus the Search Console follow-up: submit `/sitemap.xml`, inspect `/`, `/gallery`, and priority service pages, then request indexing only for changed URLs.
- [ ] **Step 5: Run the audit against a local production server** after Tasks 1–2; expect all internal assertions to pass.
- [ ] **Step 6: Commit** `test(seo): add public crawl and metadata audit`.

### Task 4: Full verification and release

**Files:**
- Verify: all files changed in Tasks 1–3
- Verify: `docs/superpowers/specs/2026-12-05-seo-indexing-design.md`

- [ ] **Step 1: Run `npm run typecheck`.** Expect exit 0.
- [ ] **Step 2: Run `npm run lint`.** Expect no errors; retain and report the three pre-existing unused `_slug` warnings if they remain unchanged.
- [ ] **Step 3: Run `npm run build`.** Expect migrations/build/static generation to complete successfully.
- [ ] **Step 4: Start the production server and run `npm run seo:verify`** with `SEO_BASE_URL=http://localhost:3000`; expect all checks to pass.
- [ ] **Step 5: Inspect the staged diff for secrets and unintended files**, then confirm `git status` contains only intended changes.
- [ ] **Step 6: Commit documentation/spec changes if needed, push `main`, and verify the Vercel deployment status.**
- [ ] **Step 7: Run the same SEO audit against `https://www.shadeksa.com` after deployment and report any external-resource warnings separately from internal failures.

## Post-release Search Console procedure

1. Submit `https://www.shadeksa.com/sitemap.xml` under **Sitemaps**.
2. Use **URL Inspection** for the homepage, `/gallery`, and the highest-priority service URLs.
3. Request indexing for those changed URLs; do not repeatedly resubmit the same URL.
4. Monitor **Pages** and **Search appearance** over the next days/weeks; external ad/analytics resource warnings are not site indexing failures.
