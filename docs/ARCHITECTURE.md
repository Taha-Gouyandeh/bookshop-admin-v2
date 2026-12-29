# Architecture

## Deployment boundary

Build React and strict TypeScript with Vite in development or CI. Deploy only the resulting dist directory to Nginx. Browser clients call the existing NestJS API directly. No Next.js, SSR, BFF, custom application server or Node.js process in production. The foundation is installed with pnpm. The release guidance below assumes Nginx serves the site at the origin root.

Assume a dedicated admin origin mounted at / to preserve legacy paths. Confirm the hostname and base path before release. Supply the public HTTPS API origin through validated build configuration. Keep secrets out of the bundle. Confirm that NestJS permits the deployed origin, Authorization and Content-Type headers, multipart requests, preflight and all observed methods.

Nginx should serve existing files first, fall back to index.html for browser navigation and return real errors for missing assets. A minimal routing example inside the static server block follows.

```nginx
root /srv/bookshop-admin/current;
location /assets/ { try_files $uri =404; }
location = /index.html { add_header Cache-Control "no-cache"; }
location / { try_files $uri $uri/ /index.html; }
```

Adapt cache headers alongside site security headers. Cache fingerprinted assets immutably. Keep old chunks available during deployment, switch releases atomically and retain a rollback artifact. Test a direct /product/edit/123 request, reload, unknown route, missing JS file and API outage separately. Never route API errors to the SPA.

## Implemented foundation

- src/main.tsx mounts the React 19 root, TanStack Query v5 provider, React Router v7 browser data router and Sonner. Route modules use lazy imports. The shell wraps / and the development destinations from src/app/navigation.ts. The /login route renders separately. React DOM has a dedicated production chunk. No application server, server loaders, prerendering or generated business routes are involved.
- src/features/preferences owns the Zustand store for the locale and theme. These preferences and the compact sidebar and folded group settings persist under bookshop.preferences. The initial locale is fa and the theme follows the system. Document language, direction, title, i18next, Sonner and CSS follow changes. The theme listens for OS changes in system mode.
- src/app owns translations and Tailwind v4 CSS. Manual shadcn/ui initialization uses components.json, the New York style with RTL enabled, semantic CSS variables, a shared class merger and a native-button adaptation in src/shared/ui. Lucide supplies icons. Components live in source with no CLI runtime dependency.
- src/shared/config/env.ts validates the public HTTPS API base with Zod at Vite startup/build and when the shared Axios client loads. The configured default is https://api.mahdibookshop.com/. src/shared/api/client.ts has no authentication interceptor, endpoint or automatic write retries.
- TypeScript strict mode includes unchecked index and exact optional property checks. Vite and TypeScript resolve @/ to src/. ESLint uses flat configuration. Prettier skips existing Markdown and generated files. Vitest runs colocated tests in jsdom. Playwright runs e2e against the static production build using Vite preview for local tests only.
- Catalog modules use React Hook Form with Zod, TanStack Table in manual mode and targeted Query invalidation. Server responses belong in Query. Keep transient inputs inside forms and UI preferences in Zustand.

## Browser organization and future responsibilities

- **App composition** owns React Router history, lazy route modules, authentication boundary, error recovery, preferences and localized layout. Resolve session state before mounting protected children. Keep filters and pagination shareable via validated URL state.
- **Feature modules** own auth, account, admins, users, roles, categories, publishers, pricing, products and media. Each keeps screens, request functions, runtime decoders, form rules and tests together. Products consume small lookup interfaces from the relevant features. Keep the product form shared between create and edit with distinct serializers.
- **Shared infrastructure** provides an Axios transport, session coordination, error types, locale utilities and accessible controls. Separate network failure, cancellation, HTTP errors and unexpected data. Preserve raw category responses through an explicit adapter. Avoid a universal envelope assumption.
- **State** uses TanStack Query for server data, local form state with React Hook Form and schema validation, and Zustand for preferences with session persistence still undecided. Include page, search and parent ID in query keys. Cancel obsolete searches. Invalidate affected detail, list and lookup queries after writes. Clear private caches on identity changes. Never persist the query cache by default.
- **Media and HTML** load editor and crop tools on demand. Track local files, pending uploads and persisted IDs separately. Prevent submit during upload. Preserve existing content order and display recoverable failures without discarding the draft.

## Verification strategy

Use unit tests for codecs, numeric normalization, validation boundaries and role selection. Exercise mocked HTTP at the network boundary with sanitized fixtures, including malformed data, concurrent 401s and ambiguous toggle failures. Use browser tests against the static build for routing, keyboard navigation, locale switches, crop and form round trips. Compare actual requests with an approved NestJS environment before closing the endpoint checklist. Keep backend compatibility tests separate from simulated UI tests.

## Authentication and HTTP infrastructure

The authentication phase supersedes the earlier foundation notes about the bare Axios client and undecided persistence.

- src/shared/api/transport.ts owns the Axios instance, validated API origin, 15-second request timeout and normalized ApiError. Public A1–A4 use this transport directly. A5 sends only the refresh bearer. None of these calls enters the protected retry pipeline.
- src/shared/api/client.ts exposes typed api.get and api.request for protected operations. It injects the access bearer and returns the HTTP body. Endpoint-specific decoders remain responsible for response envelopes. Pass the TanStack Query signal to cancel a read. No global query or mutation retry can multiply the HTTP retry budget.
- src/features/auth/session.ts coordinates the Zustand session, a per-account AbortController and one shared refresh promise. Concurrent 401 responses wait together. A delayed response from an earlier session snapshot can reuse the replacement token. Only GET and HEAD may replay, once. A failed write can renew credentials but still returns failure. Reconcile changes before any explicit resubmission. Cancelling one caller leaves other waiters active. Logout and account changes invalidate the whole scope.
- src/shared/api/query.ts owns the QueryClient used by both the provider and session cleanup. CAPTCHA challenges use cancellable queries with zero inactive retention. React Hook Form and Zod validate active fields. Direct login submissions keep sensitive variables out of TanStack mutation history. Zustand preferences remain separate from the session adapter.
- AuthBoundary handles initialization and offline recovery. ProtectedRoute wraps the shell and PublicOnlyRoute wraps /login. The UI reads identity from the session. Navigation and quick links use the same optional permission configuration as the route tree. hasPermission, usePermission and PermissionGuard provide exact membership checks. A configured section restriction also applies to nested paths unless overridden. No guessed slugs are configured.
- The test transport uses Axios mock adapters in Vitest and Playwright network interception in Chrome. Test fixtures never enter the Vite application import graph.
