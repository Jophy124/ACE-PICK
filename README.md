# ACE PICK Website

Custom Node.js / Express website for https://acepickpaddles.com/. This is not a Shopify theme.

## Run locally

Requires Node.js 20 or later. Run npm ci, node setup-local.cjs, then npm start. Open http://127.0.0.1:3000/.

## Features

- Rounded Nunito typography, original ACE PICK logo, animated product carousel and pickleball ticker.
- Image-led product catalogue with category filters, keyword search, retail prices and design selection.
- Product Buy now actions open the existing shop checkout with the exact SKU, image and price, then continue to its PayPal hosted payment page. Wholesale enquiries remain in the business section.
- Existing online shop and checkout remain available at /shop/; legacy checkout URLs redirect there.
- Private enquiry administration at /admin.html, follow-up statuses, notes and CSV export.
- Optional SMTP notifications and sales assignment configured through environment variables.

## Production release

Published on 2026-12-14. The homepage leads with product images and retail buying actions; /shop/ retains the existing storefront and order API. Existing order data and database configuration are preserved. Checkout links reuse all 26 existing PayPal product and design mappings.

Copy .env.example to .env and configure production settings. Keep the existing environment and data directory when deploying. The application only serves explicitly allowed public pages and assets. Never commit .env, customer records, administrator keys, SSH keys or node_modules.

The production service is managed by systemd and Nginx. Back up application code, private data and configuration before updates; run npm ci and node --check server.js before restarting the service. Verify HTTPS, assets, enquiries and shop routes after deployment.
