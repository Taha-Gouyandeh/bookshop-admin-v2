# Mahdi Bookshop Admin v2

A bilingual, browser-only React administration panel for the existing NestJS service. Production will serve static files through Nginx.

**Current state** — The dashboard and bilingual administration shell are available at /. The shell requires authentication. The /login route supports password and CAPTCHA-assisted SMS login. The default API origin is live, so use mocked tests for development checks. Categories, publishers and pricing use the authenticated API. Products and user management still show development notices. The legacy frontend is a read-only sibling at ../bookshop_admin.

Start with the [legacy audit](docs/LEGACY_AUDIT.md) and [migration plan](docs/MIGRATION_PLAN.md). The latter maps 24 screens to proposed v2 responsibilities. The [API register](docs/API_CONTRACTS.md) tracks 41 client operations and explains which wire details remain unconfirmed.

|Decision or task|Reference|
|---|---|
|Browser architecture and deployment|[Architecture](docs/ARCHITECTURE.md)|
|Languages, accessibility and branding|[Design system](docs/DESIGN_SYSTEM.md)|
|Sessions, authorization and untrusted data|[Security](docs/SECURITY.md)|
|Completed work and open decisions|[Progress](docs/PROGRESS.md)|
|Contributor constraints|[Working agreement](AGENTS.md)|

Authentication is tested with mocks. Release still requires backend contract and deployment verification. Dashboard analytics, payment navigation and About Us persistence have no verified client integration.

## Local development

Use Node 24 (tested with 24.13.0) and pnpm 12.21.0 for development and CI. Run commands from bookshop-admin-v2. The public default in .env matches .env.example. Override it locally via .env.local. VITE_API_BASE_URL must be an HTTPS URL ending in a slash. Never put secrets in VITE_ variables.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

## Verification

```sh
pnpm lint
pnpm format:check
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

With Google Chrome already installed, skip the browser download and use `PLAYWRIGHT_CHANNEL=chrome pnpm test:e2e` on Linux. Browser tests start a local preview of the existing dist directory on port 4173. Rebuild before testing code changes. Deploy only the contents of dist as described in [Architecture](docs/ARCHITECTURE.md).
