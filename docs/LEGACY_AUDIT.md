# Legacy audit

Static inspection of ../bookshop_admin at HEAD f7a6d50, using the on-disk source. Build output was absent from the working tree. No legacy install, execution, production calls or backend inspection took place. Findings describe code paths and likely failure modes. The [screen inventory](MIGRATION_PLAN.md) and [request register](API_CONTRACTS.md) are part of this audit.

## Navigation and unfinished work

src/Router/index.tsx uses BrowserRouter. Only login sits outside Auth. SiteLayout wraps the other screens including the wildcard. The four product routes are declared twice. There are 24 distinct screens including the fallback. See [session analysis](SECURITY.md) for the effect-based guard.

|Evidence under src|Observed behavior|Migration decision|
|---|---|---|
|screens/dashboard/home|Active users, all users and sales/order cards display literal zero. Recharts uses a local series with fixed Persian date labels and product, services, share, followers and comments values.|Show an honest landing page. No numbers until sources, units and periods are known.|
|components/sideBarPart|Payment points to /payment without a matching screen or request.|Hide the link pending verified requirements.|
|screens/dashboard/about_us|CKEditor starts empty and logs changes. No fetch, save or persistence.|Avoid accepting edits that would be lost.|
|api/api.ts|Redirects to /404 and /429 hit the same wildcard.|Differentiate missing records, missing routes and throttling.|

## Workflow and validation evidence

These are legacy UI checks, not NestJS constraints. Paths below refer to src/screens unless otherwise indicated.

- **Login and profile.** Password mode is initial. Phone must be 09 followed by nine digits. Login requires eight or more characters with a Latin letter and digit. The shared password control blocks Persian input and supports reveal. Switching to OTP fetches a CAPTCHA. Four characters enable send with valid phone. Failed send requests another challenge. Six characters enable verification. A stored access token redirects login to root. info loads the signed-in admin by ID. Changing password requires eight characters and equality, with no current-password field. The dialog closes on submission before success.
- **Administrators and users.** Admin creation checks the same phone format, both names longer than two characters and password length at least eight. Edit only sends names. Password creation/change can therefore accept values refused by login. Admin list preloads assigned roles in a multi-select, searches the first ten matches and disables an empty assignment. Confirm whether clearing all is supported. Users expose list, detail and status only. A binary active switch cannot distinguish inactive from blocked. Static avatars are presentation assets.
- **Roles.** Creation lives at /roles/permission. Edit loads the role and permission groups separately. Individual permissions and select-all operate on strings. Save needs at least one selection and a title of two or more characters. Both forms disable the title input when the name equals Coach. This hardcoded exception needs confirmation. No authoritative slug-to-action map was found.
- **Categories.** The paged list creates without parent_id. A branch reads name and children from one detail response. Each child links to another branch. Creating here supplies the current ID as parent_id. Rename sends only name. No move, delete or maximum depth logic was found. The product shortcut concatenates categoryId and categoryName into a query without escaping, so an ampersand can break prefill. Confirm whether list results include all levels.
- **Publishers.** List rows supply id and name for modal edits. Creation and rename send name only. Delete is available. The detail wrapper has no screen caller. Publisher and category dialogs lack clear nonblank submit checks. Verify duplicates, whitespace and linked-record rejection.
- **Pricing.** The unpaged list feeds the product selector. Both forms check length of size, per-unit price and binding price (each at least two), with black-and-white or multicolor selection. Price controls strip separators and return digit strings. Edit treats numeric zero as empty. No verified calculation, currency, rounding rule or repricing policy was found. Never infer a formula from the fields.
- **Product entry.** Create defaults to EN and automatic pricing. The selectors use the pricing list and first ten category and publisher matches. Category labels use immediate parent/name and can display undefined. Edit displays the category chain and chooses its last ID. The category shortcut preselects a category. Offer values are placement codes 0 none, 1 proposal, 3 bestSell, 4 bigFirst and 5 header. No code 2 is offered.
- **Product validation.** Both forms require title length at least three, author, HTML description, language and numeric publication text each at least two, paper_count at least one, nonnegative amount and offer, all three relation IDs and at least one uploaded image. Language choices are EN and FA. Manual price must reach 1000. Switching modes resets price to zero and automatic mode hides the field. Even manual mode requires pricing_id. HTML length can pass with visually empty markup. Publication format is not validated as a date.
- **Media.** components/contents accepts one selected file at a time below 200,000,000 bytes. Product forms specify image and maxSize 4, a count checked separately for pending and uploaded lists. Mixed states may exceed four. Generic controls also support audio, video and PDF. Image preview opens ReactCrop with optional free crop or original upload. Canvas scales source coordinates to natural dimensions but outputs displayed crop dimensions, risking resolution loss. The blob is named image.png even when encoded as JPEG. Each upload returns an ID before product save. Removing a preview changes local selection. Abandoned files may remain server-side.
- **Editor.** components/ck-editor uses ClassicEditor with headings, emphasis, links, lists, selection, indentation, quote, table tools and undo/redo. Product detail parses saved HTML. See security review before reuse.
- **Lists.** Router/hook.ts reads current_page and per_page with defaults 1 and 10. API calls use page instead of current_page. Page links can drop per_page. components/search delays calls by one second. In-flight responses can arrive out of order. See [design system](DESIGN_SYSTEM.md) for locale and asset evidence.

## Highest-impact defects to test

1. api/product/edit.ts always submits active. Editing an inactive book could republish it. Verify the existing PATCH behavior before allowing this case. Do not silently drop or change the field.
2. product/edit tests category.length >= 0 before reading the last ID. Empty arrays pass and can throw. The product converter also assumes content, publisher and pricing are present.
3. product/list ignores status completion and failure. Uncontrolled switches can disagree with the backend. Re-read state after success and restore on failure. Avoid resending a toggle after an ambiguous failure.
4. Session refresh can race, reload unsaved forms or leave callers pending. HTML handling and persistent bearer credentials compound exposure. See [security](SECURITY.md).
