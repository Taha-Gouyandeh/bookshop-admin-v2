# Session and security review

## Observed legacy behavior

Evidence comes from src/Router/index.tsx, redux-config/hooks.ts, redux-config/entities/user, api/{api.ts,auth,help}, components/sideBarPart and screens/login.

1. Password and OTP thunks store the whole returned session, including both bearer tokens, in Redux and double-encoded JSON in localStorage under siteName-user. Startup parses it twice without recovery for corrupt JSON. Cookie deletion helpers exist. These login paths do not set an HttpOnly session cookie.
2. Auth renders the outlet immediately and checks for a missing or empty access token in an effect after render. Protected requests may begin first. No expiry or permission check is made there. utils/permission.ts defines HasPermission but no screen uses it. Role management edits server data. It does not establish a frontend access matrix.
3. Any 401 except refresh, including a login failure, invokes handleAuthError. It reads stored credentials and calls A5 with the refresh bearer and no body. Success replaces session data, forcibly retains the previous refresh token and reloads the document. There is no coordinated refresh or explicit replay of the failed call. Multiple failures can race and rotation could be lost.
4. Missing refresh credentials, rejected refresh or refresh 401 erase the user cookie, clear all local storage and navigate to login. Sidebar logout also clears storage and replaces the location. No revocation call was found.
5. The shared promise rejects on 403 after an alert and on generic failures after message toasts. Redirects on 404/429, 401 handling and the 500 alert can leave promises unsettled. All successful non-GET calls trigger a generic success toast, including background refresh.

## V2 controls and release checks

- Confirm refresh lifetime, rotation, logout expectations and reload persistence with the backend owner. Prefer memory-only tokens if reauthentication on reload is acceptable. Any script-readable persistence raises token theft risk. Document that tradeoff before enabling persistence. Do not assume cookie authentication or add a new server component.
- Restrict bearer injection to the configured API origin. Exclude public login, CAPTCHA, OTP and refresh from automatic renewal. Coordinate one refresh per session, let waiting reads retry once and stop on repeated failure. Do not replay writes or toggles automatically. On uncertain completion, reconcile server state. Preserve drafts where safe on transient failure.
- On logout or terminal expiry cancel requests, invalidate the session generation, clear only application credentials and private caches, and reject late results. Preserve language and theme. Test concurrent expiry, logout during refresh, multiple tabs, offline failure and corrupted state.
- Get the real permission-to-operation mapping before hiding controls or gating routes. Enforce verified rules consistently in navigation, detail pages and actions. Backend enforcement remains essential. Test direct URLs, denied requests and role changes. Treat 403 separately from expired credentials.
- Login parses CAPTCHA markup and product detail parses description HTML via ReactHtmlParser. No explicit sanitization was found there. Treat both as untrusted. Verify CAPTCHA format, restrict permitted markup and URLs, sanitize rich text before rendering and test unsafe links, event attributes and embedded content. Avoid raw HTML logs. Test a restrictive Content Security Policy with approved API, image, font and editor sources.
- Validate file count, MIME type, dimensions, decoded resource use and size before upload. Verify server enforcement independently. Revoke temporary object URLs. Confirm retention of abandoned uploads. Never fabricate a removal request.
- Serve over HTTPS. Review framing restrictions, referrer policy and MIME sniffing protection at Nginx. Redact tokens, phone numbers, addresses, passwords, OTPs, CAPTCHA answers and file contents from telemetry. Handle validation arrays visibly and settle every request, including cancellation and rate limits.

## Implemented authentication boundary

The approved persistence choice for this phase is sessionStorage. The earlier options above are retained as design history. The browser contacts NestJS directly. No server session, token cookie or BFF has been added.

### Credential handling

- Zustand owns the current session. src/features/auth/storage.ts validates and allowlists fields under bookshop.session. Malformed JSON or invalid tokens result in a signed-out state. Storage failures allow memory-only use. Login secrets and CAPTCHA answers exist only in the active form and request. The app does not cache login mutations or persist their inputs.
- Browser storage is script-readable. An XSS vulnerability or compromised same-origin script could read tokens or alter identity data. Storage can survive browser session recovery and may initially be copied into a tab opened by another tab. Renewal and logout are scoped to this tab. The backend must enforce expiry and authorization for every request. See the [OWASP browser storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html).
- Logout aborts the account request scope, invalidates the refresh flight, clears the query and mutation caches and removes the session entry. It preserves preferences. No verified revocation endpoint exists. A stolen bearer can remain usable until the server invalidates it. A browser abort cannot roll back server-side work.
- The auth boundary waits for a successful A5 call before restoring a stored session. A transient failure leaves the protected outlet unmounted and offers retry or sign-out. No refresh call is made for absent or malformed storage. A5 rejection with 401/403, malformed success or an explicit identity mismatch ends the session. A second 401 on a retried current read ends it too. Ordinary 403 responses do not trigger refresh or logout.
- Redirects are held in router state and limited to known same-origin routes. Login, external destinations, protocol-relative paths, encoded path separators and unknown destinations fall back to /. Never pass credentials in redirect URLs.
- CAPTCHA uses a bounded string beginning with an SVG root, encoded into an image data URL. No HTML injection or document embedding is used. See [SVG image restrictions](https://developer.mozilla.org/en-US/docs/Web/SVG/Guides/SVG_as_an_image). Keep this rendering context isolated. Treat any new server format as a separate review.
- Permission checks require an exact string from the current permission_list. Missing permissions deny configured checks. Roles never imply a permission. No real action-to-identifier mapping was present in the legacy source. Catalog screens rely on backend authorization and display permission-denied responses. Verify the operation mapping before applying client-side restrictions.
- Axios failures are reduced to a local error category, optional HTTP status and retry deadline. Never log raw request configs, response bodies, Zustand snapshots or stored sessions. The UI displays translated messages and discards untrusted error text.

### Hosting and CORS checklist

1. Serve the SPA over HTTPS at its approved origin. The public VITE_API_BASE_URL is compiled into the bundle. Keep secrets out of all VITE_ settings.
2. NestJS or its gateway must allow the actual SPA origin and unauthenticated OPTIONS preflight for GET and POST with Authorization and Content-Type. Include CORS headers on errors so the browser can distinguish 401, 403 and 429 from network failures. Allow PATCH and DELETE when enabling the corresponding business calls.
3. Expose Retry-After with Access-Control-Expose-Headers if the service provides resend timing. The client does not rely on cross-origin cookies. Confirm API paths do not redirect authentication payloads to other origins.
4. Review CSP with connect-src limited to the approved API, img-src allowing local files and data: for CAPTCHA, object-src 'none', base-uri 'none' and frame-ancestors 'none'. Test deployed headers, including the effect of inline styles used by UI components. Exclude login, CAPTCHA and token responses from intermediary caches.
5. Verify the actual refresh response, lifetimes, rotation policy, rejected-token status codes and behavior with parallel tabs in authorized staging. Mocked tests cannot settle these questions.
