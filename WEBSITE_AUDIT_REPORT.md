# Print X Packaging website audit

## Scope and baseline

The project uses Node.js 22 or later, SQLite, browser-native JavaScript, Bootstrap CSS, Three.js, and Nodemailer. The server renders public catalog and editorial pages. Browser modules implement the Studio, checkout, accounts, and staff dashboard. SQLite holds structured account and session records plus a JSON row for most operational data.

The audit started from clean commit `813a058`. The build and seven existing pricing tests passed. Work used local servers and isolated databases. No production data, deployment, external mail, or payment transactions were involved.

The review covered route and API dispatch, customer and staff sessions, SQLite reads and transactions, checkout, responsive rendering in both languages, SEO markup, and asset delivery. The verified tests below define the coverage. The review found **11 actionable issues** in these areas.

## Findings and fixes

| Severity | Location | Root cause and implemented fix | Verification and status |
| --- | --- | --- | --- |
| High | `public/checkout.js`, `public/customer-portal.js` | Broad form selectors included the header search forms. Checkout crashed while binding shipping controls, and tracking and several account workflows attached handlers to the wrong form. Selectors now target the actual checkout or account forms. | **Verified** for checkout, tracking, and password recovery submission in Chromium at 375 px. **Partially verified** for signed-in account forms. |
| High | `src/server.mjs`, request body reader | Malformed and non-object JSON shared the generic application error path. Invalid JSON and non-object input now return HTTP 400. The reader enforces its byte limit on buffered input and returns HTTP 413 for oversized bodies. | **Verified.** Integration tests cover malformed JSON, null input, and over-limit multibyte input. |
| Medium | `src/server.mjs`, staff login | The staff attempt map had no size bound or cleanup. It now expires stale records when it reaches capacity and limits growth. | **Partially verified.** Staff login tests passed. Capacity behavior was reviewed in code. |
| Medium | `src/server.mjs`, staff sessions | Staff cookies depended on an explicit secure-cookie flag even in production mode. Production mode now enables Secure cookies, and lookup and logout share the same cookie parser. | **Partially verified.** Login, cookie attributes in local mode, logout, and session invalidation passed. Production proxy behavior was outside the test environment. |
| Medium | `src/server.mjs`, health route | The route gave a success response without touching SQLite. It now probes the state table and returns an unavailable status on a database error. | **Partially verified.** Normal startup probe passed. Database failure was not injected. |
| Medium | `public/cart.js`, cart recovery | A stored array containing entries without a design could break cart rendering. The reader filters malformed entries while preserving valid ones. | **Partially verified.** Valid cart and checkout flow covered by the API and browser checks listed below. Storage corruption was reviewed in code. |
| Low | `public/checkout.js`, checkout submission | The disabled button was only visual protection. The submit handler now checks for an active submission before posting. The server continues to enforce idempotency. | **Verified at the API level.** Replaying the same request returned the same receipt and created one order. |
| Low | `public/checkout.js`, guest checkout | Guest checkout requested private saved addresses even after it could establish that the visitor was signed out. Address retrieval now depends on the presence of a customer session. | **Partially verified.** The guest checkout path was covered. Signed-in saved-address prefill was outside the run. |
| Low | `public/app.js`, `public/cart.js`, `public/checkout.js` | General storefront routes eagerly loaded checkout UI. Cart storage is now shared independently and checkout loads only on its own routes. | **Verified.** Measured homepage transfer decreased by 2,336 bytes in all three paired runs. |
| Low | `src/customer-accounts.mjs`, `src/server.mjs` | Session expiry, staff and customer session ownership, and address lookups had no matching secondary indexes. Added indexes without altering existing rows. | **Partially verified.** Fresh database startup and staff session operations passed. Migration on an anonymized production-sized database and query timing remain open. |
| Low | `src/seo.mjs`, `src/public-pages.mjs` | Product pages had no product markup, and English-only editorial entries advertised a Bangla alternate. Product pages now emit Product JSON-LD. English-only articles use one canonical and one sitemap entry, with language markup for the editorial text. | **Partially verified.** Product JSON-LD and admin noindex passed local tests. Search engine ingestion and rich-result eligibility are untested. |

## Tests and measurements

- **Verified.** Production build completed. Eight tests passed, including the new integration test. It covers malformed requests, staff sign-in and sign-out, denial of finance changes to inventory staff, and scoped order and staff data.
- **Verified.** A 375 px Chromium journey configured a real catalog product, added it to the cart, checked out with local cash on delivery, displayed the receipt, and tracked the order. The password recovery form sent the expected local request. SMTP was disabled.
- **Verified.** A local API checkout priced 1,000 Soap Boxes at ৳7.00 per unit, applied configured delivery, rejected a changed subtotal, accepted a valid order, returned the same receipt on retry, and rejected tracking with a different email.
- **Verified.** The Chromium sweep ran 1,260 checks across 126 route and language states at 320, 375, 390, 425, 768, 1024, 1280, 1440, 1920, and 2560 px. It covered visible storefront routes, product and Studio variants, and the eight staff sections. It found no page-level horizontal overflow or page exceptions in the tested states. The sweep preceded the final checkout code split.
- **Verified.** Mobile navigation, keyboard search suggestions, tested hover and selected contrast, and desktop staff sidebar geometry passed the scripted checks. This is partial accessibility coverage.
- **Verified.** `npm audit --omit=dev` reported zero known vulnerabilities at the time of the run. The dependency manifest and lockfile are unchanged.

| Local homepage metric | Baseline | Candidate |
| --- | --- | --- |
| Median LCP across 3 mobile-emulated runs | 604 ms | 604 ms |
| CLS in each of the 3 runs | 0 | 0 |
| Median transferred bytes | 834,745 | 832,409 |

The homepage runs used 390 px Chromium mobile emulation, localhost, a fresh browser context for each sample, and no network throttling. LCP varied between runs. INP and field Core Web Vitals were unmeasured. The result verifies a small transfer saving.

## Remaining verification and deployment

- The audit used Chromium with WebGL disabled for the broad sweep. Real-device Safari and Firefox, GPU rendering, touch gestures on physical devices, and screen-reader coverage remain open.
- Admin navigation and specific staff permissions were verified. Every privileged workflow, report, data upload, large-data pagination case, and production backup restore remains outside the tested coverage.
- Local checkout used cash on delivery. Payment gateway, webhooks, courier integration, and SMTP-dependent verification and recovery require their own sandbox setup. The repository documents manual payment recording and stored integration settings.
- Use persistent `DATA_DIR` for deployment. Verify HTTPS, secure cookies, origin settings, SMTP configuration, and restore procedures on staging using non-production data.
- The production build and verified local checkout support staging review. Production acceptance still depends on environment-specific checks and explicit deployment approval.

## Files modified

- `public/app.js`, `public/cart.js`, `public/checkout.js`, `public/customer-portal.js`, `public/index.html`
- `src/customer-accounts.mjs`, `src/public-pages.mjs`, `src/seo.mjs`, `src/server.mjs`
- `test/storefront.test.mjs`
- `WEBSITE_AUDIT_REPORT.md`

## Homepage, construction pricing and stock follow-up

- **Homepage layout.** The order sidebar repeated the existing cart and Studio actions and created unused space alongside the two ready-to-order products. Removed the sidebar and duplicate section switcher from the homepage. The ready-to-order cards now share the catalog width. The customizable carousel shows four same-height cards per page and keeps its height across navigation. Verified by Chromium at 320, 390, 760, 1050, 1440, and 1875 px in English and Bangla.
- **Construction pricing.** An old quote-only flag could hide a default estimate after a usable construction rate was saved. The catalog and Studio now use saved rates consistently. The construction editor shows the current pricing status and offers a direct base-cost field. The Studio raises the starting quantity to the applicable minimum when a construction or finish requires it. Verified with a fresh local Chocolate Box rate and a Perfume Box foil selection. The test rate was applied only to disposable local data.
- **Live pricing audit.** Seven products have numeric prices covering the Shopping Bag, Perfume Box, three poly bag styles, Soap Box, and Room Mist Box. Shirt, Panjabi, Saree, Jewellery, Shoe, Mailer, Organic Food, and Chocolate boxes have no live construction rates. Construction-level add-ons such as inside print can also require a quote when their own rate is absent. Authorized staff can enter a base cost or confirmed production rules in the Catalog dashboard.
- **Inventory.** Staff can edit On hand inline from the stock row and record a reason. The server rejects stale counts and totals below Reserved. The row refreshes Available from the saved balance and the movement history shows the staff member. Verified in the browser and through integration checks for invalid and valid adjustments. The existing order data model does not connect every order to a stock SKU, so order-driven reservations were outside this change.
- **Scope.** These changes apply to Print X Packaging. Comfort Skin product rules, apparel SKU generation, flexible product content blocks, and payment or courier provider verification were outside the implemented follow-up. No provider actions or production data changes were performed.

## Visual cleanup before release

Reviewed 15 Chromium viewport captures of the homepage, catalog, product detail, Studio, and dashboard at 320, 768, and 1440 px. The ready-to-order photos were contributing their full intrinsic dimensions to the desktop grid row. The image area now has a compact baseline height and contains the entire product. Mobile Studio actions use a paired row when both actions are available. Removed unused dashboard navigation styles and superseded banner height declarations. The subsequent 105 route and viewport checks and bilingual carousel tests passed.
