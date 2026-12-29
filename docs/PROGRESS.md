# Progress

## Documentation baseline

- [x] Inspect legacy routes, screens, client requests, DTOs, session logic, forms, localization and assets.
- [x] Map 24 distinct screens and 41 request declarations to proposed v2 work. Record unsupported destinations and known defects.
- [x] Document the static deployment model, design guidance, security review and phased acceptance checks.
- [ ] Verify runtime behavior with authorized NestJS evidence. The audit used static inspection. Foundation tests do not contact NestJS.
- [ ] Implement and validate the [route and feature checklist](MIGRATION_PLAN.md) and [endpoint checklist](API_CONTRACTS.md). No legacy screen or endpoint is marked migrated.

## Next decisions

|Area|Evidence needed before sign-off|
|---|---|
|Identity|Token rotation and persistence, permission slugs, clear-all role behavior and blocked-user transitions|
|Catalog|Category envelope and ancestry order, inactive product edits, number types, price rules, currency and publication format|
|Media|Accepted formats and limits, public path handling, crop quality, retention and HTML policy|
|Deployment|Approved API and SPA origins, CORS, static hosting paths and rollback test|
|Unfinished scope|Statistics definitions and data source, payment destination and About Us read/write ownership|

Record future progress with the affected route, endpoint IDs, test evidence and remaining uncertainty. A source match alone does not establish backend compatibility.

## Foundation implementation

- [x] Initialize the pnpm project, strict TypeScript, alias resolution, Vite static build, Tailwind v4, manual shadcn/ui setup and semantic themes.
- [x] Mount the lazy preferences route, Query provider, Zustand preferences, i18next and Sonner. Configure the shared Axios client without issuing requests.
- [x] Validate the build, type checking, ESLint and Prettier. Vite emitted index.html, CSS, an entry bundle and a separate route bundle under dist.
- [x] Pass seven Vitest tests covering configuration, Axios defaults and preference controls. Pass two Playwright tests in headless Chrome covering locale, direction, browser theme changes, explicit overrides and persistence.
- [ ] Verify a real Nginx deployment, deep links once additional routes exist, and authorized backend compatibility. Authentication, permission checks, business forms and screens remain outside this phase.

### Installed direct versions

Tested with Node 24.13.0 and pnpm 12.21.0. The lockfile records transitive versions. shadcn/ui is maintained as local source.

|Package|Version|
|---|---|
|@tanstack/react-query|5.109.0|
|@tanstack/react-table|8.21.3|
|axios|1.23.0|
|class-variance-authority|0.7.1|
|clsx|2.1.1|
|i18next|27.2.17|
|lucide-react|1.96.0|
|react|19.3.1|
|react-dom|19.3.1|
|react-hook-form|7.94.0|
|react-i18next|18.0.5|
|react-router|7.18.8|
|sonner|2.0.8|
|tailwind-merge|3.7.3|
|zod|4.6.7|
|zustand|5.1.1|
|@eslint/js|10.0.1|
|@playwright/test|1.66.1|
|@tailwindcss/vite|4.3.5|
|@testing-library/dom|10.4.2|
|@testing-library/react|16.3.3|
|@types/node|24.19.5|
|@types/react|19.3.4|
|@types/react-dom|19.3.0|
|@vitejs/plugin-react|6.4.0|
|eslint|10.17.0|
|eslint-plugin-react-hooks|7.1.1|
|globals|17.15.1|
|jsdom|27.4.0|
|prettier|3.10.3|
|tailwindcss|4.3.5|
|typescript|6.0.3|
|typescript-eslint|8.77.0|
|vite|8.4.6|
|vitest|5.1.2|

## Phase 3 — Design system and application shell

- [x] Apply approved light and dark colors, reusable controls, original book artwork, existing logo and locally bundled Vazirmatn with OFL notice.
- [x] Replace the preferences harness with lazy dashboard, login preview, navigation shell, development notices and missing-page fallback. Support both language directions, grouped navigation, persistent compact mode, a mobile Sheet, breadcrumbs and appearance controls.
- [x] Keep password and OTP submission disabled. No fake session, statistics, charts or business integrations. Login and dashboard remain publicly accessible during development.
- [x] Pass ESLint, Prettier, strict TypeScript and the production build. Split React DOM into a separate chunk. The deployment artifact remains static.
- [x] Pass 9 Vitest tests and 11 Playwright tests in Chrome. Check both pages at 1440, 1024, 768 and 375 CSS pixels across both locales and both themes. No document-level horizontal overflow was detected. Browser checks include sidebar positioning, mobile dismissal, keyboard focus, active links, deep links, locale, system theme, persistence and disabled OTP submission. The initial profile test raced menu focus. It now waits for focus and verifies the intended item before activation.
- [x] Save 16 [PNG screenshots](../screenshots/) at 1440 and 375 pixels for both pages, locales and themes.
- [ ] Integrate authorized authentication and protect routes in the next phase. Business workflows, server authorization, real Nginx deployment and testing in other browser engines remain pending.

Added @fontsource-variable/vazirmatn 6.0.1 and the individual @radix-ui/react packages for alert-dialog 1.2.8, dialog 1.3.8, direction 1.2.2, dropdown-menu 2.3.3, tabs 1.2.8 and tooltip 1.5.3. No animation library was added.

## Authentication and API infrastructure

This phase replaces the disabled login preview and public shell described in Phase 3.

- [x] Connect A1–A5 to password login, CAPTCHA, SMS send and resend, OTP verification and refresh. Preserve Persian and English, form styling and visibility controls. Normalize Persian and Arabic-Indic digits while preserving leading zeros.
- [x] Add validated sessionStorage persistence, Zustand authentication state, restoration and recovery, account identity and local logout. Keep appearance preferences in their separate store.
- [x] Add an origin-restricted Axios transport, normalized errors, cancellation, timeouts and coordinated refresh. Retry eligible reads at most once. Clear private caches and invalidate late work across logout and account changes.
- [x] Protect the shell and restrict /login to anonymous users. Validate return destinations. Provide reusable permission checks for navigation and route configuration.
- [x] Pass ESLint, Prettier, strict type checking, static production build, 31 Vitest tests and 16 Playwright tests in Chrome. Mocked cases cover both login methods, CAPTCHA isolation and renewal, duplicate prevention, redirects, offline restoration, authorization checks, concurrent and delayed 401s, retry limits, cancellation, stale refresh results and cache cleanup. Responsive and preference regression tests also passed.
- [x] Confirm that the test credential markers are absent from dist. No production API calls, SMS sends or backend modifications were used for verification.
- [ ] Obtain authorized NestJS response examples for refresh rotation, identity and permission fields, CAPTCHA encoding, resend deadlines and errors. Verify actual route permission identifiers, cross-origin headers, multi-tab behavior and deployed Nginx routing. The endpoint register remains open until these checks are complete.

## Phase 5 — Shared components and catalog management

- [x] Deliver six authenticated routes for categories, publishers and pricing. Preserve existing authentication, shell, bilingual UI and themes. No packages were added.
- [x] Connect 13 catalog operations using typed adapters, cancellable Query reads and scoped invalidation. Keep form state in React Hook Form. No server data is stored in Zustand.
- [x] Build manual tables, URL-backed search and navigation, column visibility, local and remote pickers, dialogs, status badges, date and price displays, form fields and shared loading, empty and error states.
- [x] Pass Prettier, ESLint, strict TypeScript and the static Vite production build. All 43 Vitest and 25 Chrome Playwright tests passed, including existing authentication and shell regression tests. Tests use synthetic data and mocked API responses.
- [x] Verify catalog layouts at 1440, 1024, 768 and 375 pixels in Persian and English, light and dark. No document-level horizontal overflow was detected. Save 24 [catalog screenshots](../screenshots/) at 1440 and 375 pixels outside dist.
- [ ] Verify currency, pagination metadata, branch membership, ancestry, name-search semantics, status transitions, publisher dependency errors and permission identifiers against authorized NestJS evidence. B2 remains unused. Product creation is still a development destination. No backend or legacy project changes were made.
