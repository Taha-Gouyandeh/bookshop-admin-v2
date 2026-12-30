# Bilingual interface and brand baseline

## Legacy evidence

- public/index.html and manifest.json identify MahdiBookShop and the Mahdi book shop Admin Panel. public contains favicon.ico, logo.jpg, logo.png and image/{bannar.svg,login-image.webp,logo.svg,user-image.svg,userProfile.png,wallpaperbetter.jpg}.
- src/assets/image contains logo.png (login), americanFlag.png, iranflag.png and userProfile.png (layout), user-image.png and notfound.png. src/assets/font/IRANSans.ttf supplies the regular face via index.scss. Confirm brand variants, font rights and image provenance before reuse. No assets were copied.
- Bootstrap classes, custom SCSS, Lucide icons, rounded surfaces, sidebar groups, header controls, breadcrumbs, responsive tables, switches and modal forms define the legacy shell. index.scss includes purple #36005F, lavender #C3A0D6, mint #9DE0D0, light surfaces #FFFFFF and #F5F6F7, dark surfaces #161616 and #282828.
- src/i18n.js initializes English with English fallback. The stored language defaults to Persian unless explicitly en. Login and layout apply the preference. Layout sets direction and switches languages and themes. siteName-language and siteName-darkMode persist independently. The public HTML starts with English metadata. CKEditor forces Persian, some inputs force LTR and some password errors and relative dates are Persian only.
- locales/fa and locales/en have 143 and 137 distinct top-level keys respectively. Eight keys appear only in Persian and two only in English. Some refer to unrelated classes or weblogs. Do not infer functional screens from translations.
- utils/number.ts converts Persian and Latin digits, groups prices by thousands, strips non-digits from numeric input and formats dates as Jalali with Persian digits or the first ten source characters in English. Numeric stripping can silently change negative or fractional input.

## Proposed v2 rules

1. Default to fa/RTL with en/LTR available even before login. Set document lang and dir on initial render and every switch. Persist preference separately from auth. Translate navigation, titles, editor chrome, accessible labels, validation, notifications and empty states. Check key parity in CI. Keep product language independent of interface language.
2. Use CSS logical spacing and alignment. Mirror directional navigation, preserve logo orientation and isolate phones, codes and IDs with LTR direction. Use automatic direction for mixed titles and descriptions. Test long Persian text, English names and narrow screens in both directions.
3. Normalize accepted digits at the input boundary, retain leading zeros in phone and OTP strings, and reject unsupported numeric formats explicitly. Keep display grouping out of requests. Separate creation timestamps from publication text. Confirm currency, calendar, timezone and units before adding labels or conversions.
4. Define semantic tokens for primary action, surface, text, focus, danger and status in both themes. Start from the observed palette and validate contrast. Use a licensed Persian-capable font with system fallbacks. Use text alongside status color and language names alongside any flag.
5. Tables need headings, accessible actions and distinct loading, empty, filtered-empty and error states. Dialogs restore focus. Pickers support keyboard selection and clearing. Confirm deletions, disable pending switches, retain failed form values and announce results. Provide original-image upload alongside crop and an accessible removal action.

## Phase 3 implementation

The approved palette supersedes the legacy colors above. Use Tailwind semantic utilities backed by src/app/styles.css. Illustration-specific colors stay inside the reading desk artwork and its theme variables.

|Token|Light|Dark|
|---|---|---|
|background|#F6F7F9|#15171B|
|card and popover|#FFFFFF|#202329|
|border|#E5E7EB|#30343C|
|primary and focus ring|#4F46E5|#818CF8|
|foreground|#1D212B|#F2F3F7|
|muted foreground|#5E6677|#B2B9C9|

### Assets and typography

The owner-supplied logo in public/logo.png is byte-identical to the legacy login logo. Dark mode uses CSS inversion. The book stack, tea, glasses and plant are an original inline SVG in src/shared/ui/books.tsx. Both pages use that illustration without external image requests.

Vazirmatn Variable ships locally from @fontsource-variable/vazirmatn. Its [SIL Open Font License 1.1](https://github.com/rastikerdar/vazirmatn/blob/master/OFL.txt) was checked against the installed package and the copyright and license are distributed in public/Vazirmatn-OFL.txt. No legacy IRANSans file was imported. Use regular and medium weights for labels, semibold for section headings and bold for page titles. Persian dates use the Persian calendar and English dates use Gregorian formatting.

### Layout and interaction

- At 64rem and above, the sidebar occupies 16rem or a compact 5rem. Below that breakpoint the navigation opens in a modal Sheet at the inline start. The sticky header keeps the current breadcrumb visible. At narrow widths ancestor links are hidden. The profile dropdown shows the session name with a phone or translated label fallback.
- Locale, theme, compact mode and folded groups persist in bookshop.preferences. The mobile drawer always starts closed. Radix receives direction from the same locale as the document. Directional chevrons mirror while the logo and artwork keep their orientation.
- Navigation uses a skip link, focus outlines, named icon controls, active page markers and keyboard-operable groups. Sheets and menus support Escape. The reduced-motion media query disables CSS animation and transitions.
- The dashboard date is local to the browser. Categories, publishers and pricing open their working modules. Other quick links still open development notices. Keep the two catalog and user lists compact. Use real business data only when verified.
- Login uses password and one-time code tabs. The phone field stays LTR. Submission is disabled while pending. SMS requests require a valid challenge and respect any server-provided retry deadline. Changing methods unmounts the password input and resets password visibility.

### Shared controls

The source components in src/shared/ui follow the existing shadcn conventions. Use button.tsx for button variants, elements.tsx for native inputs and selects, badges, cards, skeletons, page headers with action slots, breadcrumbs, loading, empty and error states and Sonner exports. Use overlays.tsx for dropdowns, tooltips, dialogs, confirmation dialogs and Sheets, and tabs.tsx for tab lists and panels. Radix handles focus and keyboard interaction. Supply translated labels and descriptions at call sites.

Regenerate [screenshots](../screenshots/) after a production build with `CAPTURE=1 PLAYWRIGHT_CHANNEL=chrome pnpm test:e2e` on a machine with Chrome. Screenshots are QA artifacts outside dist.

## Phase 5 administration controls

Catalog pages use the existing shell, PageHeader action slot and a single table surface. The desktop table uses a tinted heading row, subtle dividers, compact icon menus and a primary text column. Below 40rem, labeled values stack per record with actions at the inline end. The primary column and actions stay visible. The active status badge uses the semantic success token and text. Inactive status uses a neutral badge.

- src/shared/table/table.tsx contains DataTable, DataTableToolbar, DataTablePagination, DataTableColumnVisibility and LoadingSkeleton. TanStack Table uses manual pagination and filtering with sorting disabled. EmptyState and ErrorState come from shared/ui/elements.tsx. Retry is explicit.
- src/shared/table/state.ts reads current_page, per_page and name. Default page sizes are 10, 20 and 50. Changing search or size returns to page one. Repeated hidden parameters preserve column choices in the URL. Nested category search uses child_name to keep the root search intact. Hierarchy links use server parent data and visited ancestors when available.
- DebouncedSearch waits 350 ms, supports immediate Enter and cancels superseded input. SearchableCombobox accepts a complete local collection. RemoteCombobox requests matches by term through TanStack Query and displays them without additional filtering. These pickers are available for later forms. Printing uses a two-option select.
- shared/ui/admin.tsx provides StatusBadge, RowActions, ConfirmDialog, NameDialog, FormField, PriceInput and DateDisplay. Forms use React Hook Form and Zod. Keep failed draft values, show an inline localized error and lock pending submissions. Destructive actions use an alert dialog with cancellation. Uncertain toggle and delete outcomes require checking current state before retrying.
- Price editing uses ungrouped digits with a localized grouped preview. DateDisplay formats the source calendar date in UTC to avoid shifting the date across time zones. It displays the Persian calendar for fa and Gregorian for en. Original timestamps remain on the time element.
- Use `CAPTURE_CATALOG=1 PLAYWRIGHT_CHANNEL=chrome pnpm test:e2e e2e/catalog.spec.ts` following a production build to regenerate the catalog screenshots in [screenshots](../screenshots/). The example records belong to the browser fixtures only.

## Phase 6 — Product workspace

- Keep cover and title together in the first table column. Open detail from the title or the action menu. Carry search, page, page size and hidden columns through product navigation. Use the existing compact mobile row layout.
- Group book information and pricing beside categorization and media on wide screens. Stack the groups on small screens. Keep the editor full width, with a wrapping toolbar. The sticky footer shows validation, pending media, write failures and unsaved changes. Protect dirty drafts on navigation and browser unload.
- The category picker separates selection from drilling into children. Ancestor controls change the current context. Root paging and search use server results. Keep product language independent of the interface locale and editor direction.
- ProductMediaUploader queues up to four images, one crop dialog at a time. Choose free selection or a centered 1:1, 2:3 or 3:4 preset. Drag or resize the selection and inspect the preview with source-pixel dimensions. Reset clears the selection. Upload original and Upload crop are separate actions. Cancel skips the current image. An upload failure retains the prepared file for retry. A successful replacement retains its position.
- Keep image coordinates physical in both locales. The preview uses a small canvas. Confirmation uses a separate canvas sized from rounded source boundaries. Encode JPEG and WebP at requested quality 0.96, PNG losslessly. Browser encoders may fall back to PNG. Cropping produces one still frame and discards original metadata. Original uploads retain file bytes and may include metadata.
- Local selection accepts JPEG, PNG and WebP below the legacy 200,000,000-byte threshold. To bound memory, check headers before decoding, limit the JPEG header scan to 1 MiB and reject images over 24 megapixels or 8192 pixels on either edge. Recheck decoded dimensions. These are client safeguards. The backend must enforce its own limits and validate file contents.
- RichTextEditor uses Tiptap with localized shadcn controls, active formatting states, paragraph direction, alignment, lists, links and tables. Editor and detail share book-prose styles. Preserve the sanitized HTML draft until the first document edit. Edited content is serialized as HTML. DOMPurify filters initial HTML, pasted content, changes, submission and display. Allow HTTP(S), mailto, tel and relative links. Only approved text alignment survives inline CSS filtering.
- Review legacy documents before publication. Scripts, event handlers, embeds, inline images and unsupported styles are stripped even on a metadata-only save. Editing can normalize wrappers, indentation, table cell styles, captions and unsupported marks. The form warns about legacy formatting. Verify representative CKEditor samples with the content owner. Server sanitization remains necessary.

After a build, run `CAPTURE_PRODUCTS=1 PLAYWRIGHT_CHANNEL=chrome pnpm test:e2e e2e/products.spec.ts` to capture synthetic records in [screenshots](../screenshots/). The list, creation, edit, details, crop dialog and formatted Persian editor are captured for Persian light and English dark at 1440 px, and Persian dark and English light at 375 px.
