# Integration notes

The controllers render Thymeleaf templates from `src/main/resources/templates`. All pages use `fragments/layout.html` for the stylesheet, shared JavaScript and role-aware navigation. The dashboard keeps the original URL `/librarian/dashboard.html` and uses the same layout. Its charts and the barcode library are served locally.

The public catalog, staff records and admin accounts use their actual controller routes. Keep form field names, CSRF processing, server-side role checks and script-generated controls in sync when editing the UI. The former nested prototype directory and duplicate branch snapshots are excluded from the integrated source.

Catalog availability is refreshed from the versioned stock endpoint. Forms continue to work with the original POST endpoints when JavaScript is unavailable. Uploads use multipart forms; JPEG/PNG content is decoded and normalized before storage in MySQL.

See [ENDPOINTS.md](ENDPOINTS.md) for route ownership and [TESTING.md](TESTING.md) for reproducible checks.
