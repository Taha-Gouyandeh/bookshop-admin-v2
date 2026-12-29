# NestJS compatibility register

This is also the endpoint migration checklist. Each unchecked row names the proposed client operation. Evidence comes from the working tree under ../bookshop_admin/src/api, grouped by directory (permissions live in role/list.ts, content in uploader/image.ts). Method, relative path, parameters and response reads are verified in client source only. No controllers, live responses or server validation were verified. Check a row only after comparing serialized requests and responses with approved fixtures or staging and testing the consumer. Retire unused calls explicitly.

## Transport

api.ts concatenates https://api.mahdibookshop.com/ with paths below (shown with a leading slash for readability). Replace :id with the record ID. A1–A4 have no bearer, A5 uses Authorization Bearer with the refresh token, all others use the access token. Bodies are JSON unless marked multipart. A dash means no payload. Q means query parameters only. Page queries send page and per_page plus the named search field when defined. Category name defaults to an empty string.

Axios response.data is the HTTP body. Response names below refer to body.data unless marked raw. Page(T) reads an array there and current_page, per_page and total on the body itself (help/index.ts). Unknown means the wrapper returns body.data with no reliable shape. ID means the screen depends on body.data.id, other keys unknown. Category writes return the whole body opaquely. Do not infer success codes or required fields from these reads.

|Done|ID|Method and path|Input|Response|Target operation|
|---|---|---|---|---|---|
|[ ]|A1|GET /captcha|–|{id,captcha} strings|auth.challenge|
|[ ]|A2|POST /otp/send|phone,captcha_id,captcha_text|unknown|auth.sendCode|
|[ ]|A3|POST /admin/login-otp|phone,password (OTP string)|Session|auth.verifyCode|
|[ ]|A4|POST /admin/login|phone,password|Session|auth.login|
|[ ]|A5|POST /admin/refreshToken|–|Session with old refreshToken overlaid locally|auth.refresh|
|[ ]|D1|GET /admin|Q page,per_page,phone|Page(Admin)|admins.list|
|[ ]|D2|GET /admin/:id|–|Admin|admins.detail|
|[ ]|D3|POST /admin|phone,password,first_name,last_name|ID|admins.create|
|[ ]|D4|PATCH /admin/:id|first_name,last_name|ID|admins.rename|
|[ ]|D5|PATCH /admin/change-password|password|unknown|account.password|
|[ ]|D6|PATCH /admin/change-status/:id|–|unknown|admins.toggle|
|[ ]|D7|PATCH /admin/role-assign/:id|role (string ID array)|unknown|admins.assign|
|[ ]|U1|GET /user|Q page,per_page,phone|Page(User)|users.list|
|[ ]|U2|GET /user/:id|–|User|users.detail|
|[ ]|U3|PATCH /user/change-status/:id|–|unknown|users.toggle|
|[ ]|R1|GET /role|Q page,per_page,title|Page(Role)|roles.list|
|[ ]|R2|GET /role/:id|–|Role|roles.detail|
|[ ]|R3|GET /permission|–|PermissionGroup[]|roles.permissions|
|[ ]|R4|POST /role|title,permission_list (string array)|unknown|roles.create|
|[ ]|R5|PATCH /role/:id|title,permission_list (string array)|unknown|roles.update|
|[ ]|R6|DELETE /role/:id|–|unknown|roles.remove|
|[ ]|C1|GET /category|Q page,per_page,name|Page(Category)|categories.list|
|[ ]|C2|GET /category/:id|Q name|raw Category expected|categories.branch|
|[ ]|C3|POST /category|name,parent_id optional|raw unknown|categories.create|
|[ ]|C4|PATCH /category/:id|name|raw unknown|categories.rename|
|[ ]|C5|PATCH /category/change-status/:id|–|raw unknown|categories.toggle|
|[ ]|B1|GET /publisher|Q page,per_page,name|Page(Publisher)|publishers.list|
|[ ]|B2|GET /publisher/:id|–|Publisher|publishers.detail (wrapper only, review need)|
|[ ]|B3|POST /publisher|name|unknown|publishers.create|
|[ ]|B4|PATCH /publisher/:id|name|unknown|publishers.rename|
|[ ]|B5|DELETE /publisher/:id|–|unknown|publishers.remove|
|[ ]|P1|GET /pricing|–|Pricing[]|pricing.list|
|[ ]|P2|GET /pricing/:id|–|Pricing|pricing.detail|
|[ ]|P3|POST /pricing|Rate|unknown|pricing.create|
|[ ]|P4|PATCH /pricing/:id|Rate|unknown|pricing.update|
|[ ]|M1|POST /content|multipart file (one File)|Content|media.upload|
|[ ]|T1|GET /product/admin|Q page,per_page,name|Page(Product)|products.list|
|[ ]|T2|GET /product/admin/:id|–|Product|products.detail|
|[ ]|T3|POST /product/admin|Book|ID|products.create|
|[ ]|T4|PATCH /product/admin/:id|Book plus status set to "active"|unknown|products.update|
|[ ]|T5|PATCH /product/admin/status/:id|–|unknown|products.toggle|

## Fields read or serialized

Names follow the converters and src/DTO. IDs are typed as strings. Treat timestamps as strings. Optionality, nullability and enum completeness need confirmation. Unless specified, scalar text inputs are strings.

- Person fields are id, phone, first_name, last_name, status, created_at. Session adds accessToken, refreshToken, role (id/title pairs) and permission_list (strings). Both lists default to empty. Admin adds permissions and role pairs to Person. User adds address. DTOs suggest active/inactive for admins and products, also blocked for users.
- Role reads id, title, permission_list and created_at. PermissionGroup contains group and permission_list (string array). Verify the actual permission values and assignment replacement semantics.
- Category reads id, name, status, created_at, parent and children (recursive array for children). C2 passes the entire body through convertCategory unchanged. Confirm nesting separately from C1. Publisher reads id, name, created_at.
- Rate contains size, price and bookbinding_price as strings and is_multi_color as boolean. Pricing adds id and created_at. Content reads id, path and created_at. The client derives link by removing the first uploads/ from path and prefixing the API origin.
- Book sends title, description (HTML), language, publish_date, author_name, paper_count, offer, amount, is_auto_price (boolean), price, pricing_id, category_id, publisher_id and content_ids (string array). The internal content_id becomes plural on the wire. Both wrappers coerce paper_count, offer and amount to numbers. Price is typed numeric but the numeric input emits strings. Create forwards price unchanged (initial zero or potentially a string), edit coerces it to number. Capture both modes before standardizing.
- Product reads the Book scalar fields through price plus id, status, created_at, category (Category array), content (Content array), publisher (Publisher) and pricing (Pricing) in place of write IDs. Check omitted relations and empty arrays.

## Failure contracts still to capture

The client checks HTTP status and reads body.message as string or array on generic failures. See [security](SECURITY.md) for branch behavior. Capture sanitized examples of validation, forbidden access, expiry, missing IDs, rate limiting, conflicts and empty success bodies. Verify exact pagination types, upload limits, token rotation, currency, dates, status changes and inactive edits before enabling dependent writes. No source evidence for logout, statistics, payments, About Us persistence or file deletion requests.

## Phase 3 verification boundary

Dashboard shortcuts and login controls issue no API requests. A1–A5 and all business operations remain unchecked. The development notices do not imply endpoint availability.

## Authentication implementation evidence

A1–A5 are implemented in src/features/auth/api.ts and tested with mocked HTTP responses. The register remains unchecked for live compatibility pending authorized fixtures or staging verification. The following distinctions are important.

|Operation|Observed legacy contract|V2 behavior and outstanding evidence|
|---|---|---|
|A1|GET /captcha, body.data.id and body.data.captcha|Assumes a string ID and raw SVG. Other formats fail closed with a refresh option. Confirm production encoding.|
|A2|POST /otp/send with phone, captcha_id and captcha_text|Success advances to verification. Resend requests a fresh A1 challenge and repeats A2 after user input. No separate resend endpoint or fixed interval was found.|
|A3|POST /admin/login-otp with phone and password|The six digits are sent as a string under password, preserving leading zeros.|
|A4|POST /admin/login with phone and password|Uses the original password without digit conversion. Phone digits are normalized to ASCII.|
|A5|POST /admin/refreshToken with refresh Bearer and no payload|The legacy converter overwrites any returned refreshToken with the previous token. V2 preserves that behavior. Rotation is unverified and would require revisiting this policy before rollout.|

A2 uses an accessible [Retry-After header](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After) in seconds or HTTP-date format when present. Without a valid deadline the UI permits requesting a new challenge. No JSON timer field or SMS expiry duration is assumed. The server must enforce resend limits.

A3 and A4 require nonempty string id, accessToken and refreshToken. Optional names, phone, role pairs and permission_list are allowlisted. A5 requires an accessToken, retains previous identity fields if omitted, rejects a conflicting ID and defaults missing permissions and roles to empty. These decoder choices need comparison with real examples. Status and creation timestamps are unused by the authentication UI. A5 is also used on startup as a client restoration policy. No token introspection, logout or revocation request was added.

Credential and code failures use generic localized feedback for 400, 401 and 422. Other errors use normalized transport categories. Confirm actual error statuses and validation details before assigning more specific meanings.

## Phase 5 catalog implementation

The authenticated client in src/shared/api/client.ts sends the following 13 operations. The feature adapters validate reads with Zod. Writes treat successful bodies as opaque and request updated server state. The original register remains open for independent backend verification.

|IDs|Adapter and wire behavior|Evidence still needed|
|---|---|---|
|C1|features/categories/api.ts passes page, per_page and name, including an empty name, to GET /category. The table displays the returned page unchanged.|Confirm whether an empty search returns only roots. No parent filter or client-side pruning is applied.|
|C2|GET /category/:id reads the category directly from the HTTP body. The query contains only name. Optional parent and children are read from this object. No data envelope or child pagination is assumed.|Confirm parent depth and how the server applies the name parameter. The legacy wrapper accepts name, while its branch screen used the empty default.|
|C3–C5|POST /category sends name alone for a root, or name and parent_id for a child. PATCH /category/:id sends name. PATCH /category/change-status/:id has no body.|Confirm duplicate names, status values, propagation to children and response shapes. The UI never infers the resulting status.|
|B1, B3–B5|features/publishers/api.ts pages GET /publisher with page, per_page and optional name. Create and rename send name only. DELETE /publisher/:id has no payload.|B2 remains unused because rows provide the editable values. A 409 or 422 on deletion suggests a possible dependency. The UI does not claim the specific dependency is known.|
|P1–P4|features/pricing/api.ts reads body.data as an array for the unpaged list and an object for detail. Writes contain only size, price and bookbinding_price as strings and is_multi_color as a boolean.|Confirm currency, valid bounds, uniqueness and handling of existing one-digit prices. No formula, scaling or currency conversion was added.|

### Serialization and compatibility decisions

- Category and publisher pages expect a data array and numeric current_page, per_page and total on the body. The browser uses current_page and converts it to the request parameter page. Column visibility, navigation context and other URL values are never forwarded as API filters. Only the name parameter is used for search. No sort parameter is sent.
- Legacy DTOs type IDs as strings. The category detail decoder accepts additional hierarchy properties. An unexpected response produces a localized error instead of an invented empty list.
- Pricing reads retain strings and also tolerate safe nonnegative integer amounts, consistent with the legacy edit form converting values to strings. Editing uses digit strings without floating-point parsing. Persian and Arabic-Indic digits map to ASCII. Group separators are display-only. Invalid pasted decimal, signed or grouped inputs fail validation. Legacy minimum lengths of two characters for size and two digits for each amount are enforced.
- The legacy locale dictionaries include a Toman label. No pricing call, form or converter proves the backend monetary unit. Until the backend owner confirms it, show grouped base values without a Rial or Toman suffix.
- Feature-specific query keys include the parameters used on the wire. Category writes invalidate the category family because a changed name or status can occur in multiple ancestor and branch responses. Publisher writes invalidate publisher lists. Pricing writes invalidate the list and the edited detail when applicable. HTTP 403 never triggers renewal. Ambiguous writes trigger reconciliation without automatic replay.
