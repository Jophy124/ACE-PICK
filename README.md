# ACE PICK Website

Independent product and brand website for [acepickpaddles.com](https://acepickpaddles.com/), built with Node.js and Express.

## Local preview

Requires Node.js 22 or later.

Run npm ci, then node setup-local.cjs, then npm start in PowerShell.

Open http://127.0.0.1:3000/. The local setup creates a development-only .env and admin key file; they stay local and are excluded from Git.

## Features

- Product catalogue with category and keyword search, product detail images, design selection, and enquiry form.
- Product enquiries saved in the private data/ directory.
- Private admin page at /admin.html for reviewing enquiries.
- Responsive English storefront with bundled fonts and media.

For a production deployment, configure server environment variables using .env.example. Never publish production credentials or enquiry records.
