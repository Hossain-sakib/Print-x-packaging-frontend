# Print X Packaging

Public packaging catalog, Shopping Bag design studio, and staff dashboard. Requires Node.js 22.13 or newer. Run `npm ci` and `npm run build` before starting the app.

```sh
ADMIN_EMAIL=owner@example.com ADMIN_PASSWORD='your unique password of at least 12 characters' npm start
```

Supply production credentials through your hosting environment. The bootstrap creates the admin on first run. Open `http://localhost:3000/admin` to sign in, `/` for the catalog, and `/studio` for the Shopping Bag designer.

Set `DATA_DIR` to a writable, persistent directory outside the deployed files. Back up the SQLite database using a SQLite-aware backup. Use a single app instance and set `SECURE_COOKIES=true` behind HTTPS. If the reverse proxy rewrites Host, include the public URL in the comma-separated `APP_ORIGINS` value. Set `INTEGRATION_ENCRYPTION_KEY` to 32 random bytes encoded as base64 before storing gateway or courier credentials. Protect and retain the key for future access to encrypted settings.

Update product and contact details under Catalog & customization. Add confirmed contact channels before publishing. Pricing policies default to rotated sheets where they fit, the smallest fitting press, prorated rates, one print run per job, one handle charge per bag, a die charge per estimate and a zero autolock surcharge. Edit any of those policies in staff settings.

The studio previews uploaded artwork in the browser. Staff record manual payments and refunds. Gateway and courier configuration stores encrypted credentials and remains unverified until a live integration is implemented.

Use Catalog & customization to create product types and upload past-work posts. Draft photos remain private until publication. Each post can have up to four photos. Browsers optimize photos before upload. Product types beyond Shopping Bag can use editable quantity pricing with a minimum, per-unit rate and setup fee. Keep online pricing disabled for products that need a different calculator until their production formula is available.

Studio orders are saved as pending and unpaid using a server-calculated price. Staff confirm artwork and delivery separately. Image uploads in the Shopping Bag Studio remain local to the customer's browser. Uploaded portfolio photos are stored in the same persistent SQLite database as staff data.

## Hostinger Node.js deployment

Connect the GitHub repository on branch `main`, with the repository root as the app root. Choose Node.js 22.13 or later, npm, build command `npm run build`, and entry file `start.cjs`. Leave the output directory empty when the interface permits it. Hostinger's assigned `PORT` is used automatically. Configure `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `DATA_DIR`, `SECURE_COOKIES=true`, and `APP_ORIGINS=https://printxpackaging.com` in hPanel. Keep the persistent data directory outside the release. On the first successful start, check `/api/health`, `/studio` and `/admin`.

The public catalog groups visible products by the category set in Catalog & Customization. Published photos appear on product cards and detail pages. Hidden products remain editable in the dashboard. Scheduled promotion banners appear in the homepage slider.

## Customer accounts and verification mail

Customer sessions are independent of staff sessions. Registration requires a one-time verification link before a customer can set a password. Enable it in Hostinger with `PUBLIC_ORIGIN=https://printxpackaging.com`, `SMTP_HOST`, `SMTP_PORT` (465 for TLS or 587 for STARTTLS), `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM` (an address authorized by that mailbox). Set secrets in the Hostinger environment rather than Git. With incomplete mail configuration, registration is disabled and existing customer logins still work.

Guests retain customization options in their browser. Signed-in customers can resume product drafts across devices. Artwork files remain in the Studio’s local preview. Under Catalog & customization, configure a product’s base pricing, then add quantity tiers or option groups with per-unit or per-order surcharges. Keep online estimates disabled until the corresponding production rates have been confirmed.


## Project layout

- `public/` holds browser modules, site markup and brand assets.
- `public/styles/` holds shared styles, storefront and workspace layouts, Studio interaction styles, and Print X brand overrides.
- `scripts/build-assets.mjs` copies the pinned Bootstrap stylesheet into the published assets.
- `src/` holds the Node server, pricing, account and dashboard workflows, and the original catalog photos used by the catalog migration.
- `test/` contains pricing regression checks.


Cart checkout uses the enabled shipping and payment methods from Payments and shipping. Enable at least one of each to accept cart orders. Cart prices and shipping are recomputed on the server at submission. Direct Studio orders remain available. The order tracking page requires the reference and the email entered at checkout.

Accounts, pending orders, and saved designs are managed separately from staff access. Customers see orders placed while signed in. Registration and password reset email use the SMTP settings above. Blog posts and policy pages can be edited and published under Promotions. The recognized policy slugs are `privacy-policy`, `terms-and-conditions`, `shipping-policy`, `return-and-refund-policy`, and `custom-order-policy`.
