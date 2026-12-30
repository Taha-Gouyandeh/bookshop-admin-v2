# Migration plan and parity checklist

Keep existing URLs for bookmarks. Each row maps a unique legacy screen under src/screens to a proposed v2 destination at the same path. IDs refer to the [41 endpoint checks](API_CONTRACTS.md). A checked row requires working navigation, relevant endpoint checks, both locales, keyboard access and loading, empty, failure and forbidden tests where applicable. Blocked features require a documented scope decision before closure.

|Done|Path|Legacy screen → proposed responsibility|API IDs|
|---|---|---|---|
|[ ]|/login|login → password, CAPTCHA, OTP send and verify, redirect|A1–A4|
|[ ]|/|dashboard/home → authenticated landing, statistics blocked|none|
|[ ]|/info|info → own admin details and password confirmation modal|D2,D5|
|[ ]|/dashboard/about-us|dashboard/about_us → unavailable state until read/save verified|none|
|[ ]|/admin|admin/list → phone search, pagination, status, role search, add/remove and submit selection|D1,D6,D7,R1|
|[ ]|/admin/new|admin/new → create and open details|D3|
|[ ]|/admin/info/:id|admin/info → identity, status switch|D2,D6|
|[ ]|/admin/edit/:id|admin/edit → load and update names, open details|D2,D4|
|[ ]|/user|user/list → phone search, pagination and status|U1,U3|
|[ ]|/user/info/:id|user/info → contact, address and status|U2,U3|
|[ ]|/roles|roles/list → title search, pagination, edit link and deletion|R1,R6|
|[ ]|/roles/permission|roles/permission → create role with grouped permissions and select all|R3,R4|
|[ ]|/roles/:id|roles/edit → preselect and edit title and permissions|R2,R3,R5|
|[ ]|/category|category/list → name search, pagination, root creation, rename, toggle and drill down|C1,C3–C5|
|[ ]|/category/children/:id|category/children → recursive navigation, add child, rename, toggle and prefill new product|C2–C5|
|[ ]|/publisher|publisher/list → name search, pagination, create and rename dialogs, delete|B1,B3–B5|
|[ ]|/pricing|pricing/list → inspect rates and open forms|P1|
|[ ]|/pricing/new|pricing/new → create size, color and charges, return to list|P3|
|[ ]|/pricing/edit/:id|pricing/edit → load, update and return to list|P2,P4|
|[ ]|/product|product/list → name search, pagination, status and navigation|T1,T5|
|[ ]|/product/new|product/new → product form, optional category prefill, upload and open details|C1,B1,P1,M1,T3|
|[ ]|/product/info/:id|product/info → images, HTML description, metadata and price breakdown|T2|
|[ ]|/product/edit/:id|product/edit → hydrate form, retain/remove images, edit and reopen|T2,C1,B1,P1,M1,T4|
|[ ]|*|404 → authenticated missing page and recovery|none|

## Shared features and unresolved destinations

- [ ] Shell covers protected routing, session restoration, A5 refresh, logout, collapsible sidebar, account link, breadcrumbs and page titles. Test direct entry, back and reload including /roles/permission versus dynamic IDs.
- [ ] Shared controls cover debounced search, page links and counts, tables, dialogs, confirmations, switches, password visibility, validation, spinners and notifications. Preserve URL parameters and reconcile changes after writes.
- [ ] Apply Persian and English, direction, digit conversion, dates, prices, light/dark preferences and reviewed brand assets across shell, login, errors and editor.
- [ ] Shared product form covers every Book field, EN/FA, offer codes, automatic/manual pricing, searchable relations, rich text, preview, optional crop, original upload, removal and retry. Verify inactive edits and image order.
- [ ] Record a decision on unused B2 and generic audio, video, PDF, card and IBAN controls. No dedicated screens were found.
- [ ] Keep /payment out of navigation pending scope and contract evidence. It is a broken link. Handle legacy /404 and /429 as fallback/error cases, with rate-limit feedback in context. /dashboard is a grouping path without its own screen.
- [ ] Confirm statistics definitions and About Us ownership, language model and persistence before scheduling them. No speculative backend requests.

## Proposed delivery order

1. **Evidence and decisions.** Collect sanitized NestJS examples and permission matrix. Resolve session persistence, refresh rotation and deployment origin. Approve parity exceptions.
2. **Foundation.** Set up static builds, Nginx fallback tests, bilingual accessible shell, typed transport, session lifecycle and login. Pass concurrent expiry and deep-link tests.
3. **Access management.** Deliver profile, roles, admins and users. Verify denied actions, self-access, assignment and status reconciliation with limited accounts.
4. **Catalog dependencies.** Deliver categories, publishers and rates. Exercise nested branches, special characters, deletion conflicts and price serialization.
5. **Products.** Integrate media, description, pricing and catalog lookups. Round-trip active and inactive records, empty relations, failed uploads and both price modes against approved data.
6. **Release.** Resolve or explicitly defer blocked rows. Compare workflows in both languages and themes. Test production static output and rollback to the previous artifact. Switch traffic only after sign-off on outstanding risks.

## Phase 3 UI coverage

The shell and dashboard now render at / and the sign-in interface renders at /login. Catalog and user links, profile and legacy detail paths use development notices. Unknown paths use a missing-page state. Route checks above stay open until the corresponding permissions, data and workflow acceptance checks pass.

## Authentication phase coverage

Password and CAPTCHA-assisted SMS login, restoration, protected navigation, header identity and local logout now run against the A1–A5 client contracts. Mocked verification covers these workflows. Keep the route and endpoint acceptance checks open pending authorized NestJS verification and permission mapping.

## Phase 5 catalog delivery

The following checks represent client implementation and mocked verification. The original route and API acceptance rows require authorized backend evidence before closure.

|Delivered|Route|Coverage|
|---|---|---|
|[x]|/category|C1, C3–C5. Paged list, name search, root creation, edit, status confirmation and drill-down.|
|[x]|/category/children/:id|C2–C5. Current branch, hierarchy links, up navigation, child creation, rename and status. Product shortcut encodes categoryId and categoryName.|
|[x]|/publisher|B1, B3–B5. Search, pagination, creation, rename, delete confirmation and conflict recovery.|
|[x]|/pricing|P1. Complete unpaged list with presentation-only column settings.|
|[x]|/pricing/new|P3. Four validated fields and return to the pricing list.|
|[x]|/pricing/edit/:id|P2 and P4. Detail hydration, string-preserving edits and cache invalidation.|

- [x] Add manual server tables, URL state, column visibility, ellipses, keyboard controls, responsive rows, searchable pickers and localized states.
- [ ] Verify list membership, hierarchy depth, paging types, status transitions, publisher constraints, currency and permission mappings against approved NestJS evidence.
- [x] Phase 6 connects /product/new to the category shortcut and submits the selected category ID.
- [ ] Revisit B2 if a separate publisher detail workflow is approved.

## Phase 6 — Client implementation checklist

These checks track client delivery and mocked verification separately from the release checks above.

|Client|Route|Implementation and API IDs|
|---|---|---|
|[x]|/product|features/products/list.tsx uses T1, T5, the shared manual table, URL-backed search and paging, cover thumbnails and row navigation.|
|[x]|/product/new|features/products/form.tsx uses C1, C2, B1, P1, M1 and T3. Includes category prefill, hierarchy navigation, both pricing modes, placement codes, media, HTML and draft protection.|
|[x]|/product/info/:id|features/products/detail.tsx uses T2 and T5. Includes gallery, metadata, pricing, stock, status, sanitized HTML and edit navigation.|
|[x]|/product/edit/:id|The shared form uses T2, C1, C2, B1, P1, M1 and T4. Preserves inactive status and ordered image IDs, supports replacement, removal and retry, and returns to detail.|

- [x] Replace the legacy crop preview with percentage selection and actual source-resolution Canvas output. Verify the parsed multipart file and the original-file alternative.
- [x] Replace CKEditor with lazy Tiptap and maintain an HTML boundary. Test links, tables, Persian text, formatting and sanitation.
- [ ] Obtain approved request and response examples for T1–T5 and M1. Compare representative stored CKEditor documents and image files. Verify status preservation under concurrent changes and the handling of unreferenced uploads before release.

### Catalog regression checks

- [x] C1, B1 and T1 share validated integer pagination normalization. Cover number and digit-string metadata, null optional relations, extra fields, malformed records and repeated Query reads.
- [x] Check C2, pricing, product detail, uploads and authentication for shared pagination parsing. These use separate shapes. Retain their independent validation.
- [ ] Compare the failing endpoint's redacted Axios shape and rejected field paths against approved runtime evidence.

- [x] T1 and T2 product price compatibility. Validate top-level digit strings independently of nested pricing, render formatted prices on list and detail, and preserve the existing edit payload type.
