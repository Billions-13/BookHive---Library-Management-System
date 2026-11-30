# Integration notes (Member 3)

What Member 3 has added, and the small changes the other members need to make so it works on every page. Member 3 does not edit Java code, templates or CSS owned by Members 1 and 2.

## Added by Member 3

| File | Purpose |
| --- | --- |
| [Dockerfile](../Dockerfile), [.dockerignore](../.dockerignore), [railway.json](../railway.json) | Build and deploy on Railway |
| [static/js/app.js](../src/main/resources/static/js/app.js) | Shared JavaScript for every page (features below) |
| [static/librarian/dashboard.html](../src/main/resources/static/librarian/dashboard.html), [static/js/dashboard.js](../src/main/resources/static/js/dashboard.js) | Chart.js statistics page at `/librarian/dashboard.html`, based on `GET /api/stats`, refreshed every minute, waits for the network when offline |
| [src/test/js](../src/test/js) | 24 automated JavaScript tests (`npm test`) |
| [.github/workflows/ci.yml](../.github/workflows/ci.yml) | CI: build, JavaScript tests, MySQL + Postman integration run |
| [docs/BookHive.postman_collection.json](BookHive.postman_collection.json), [docs/postman](postman) | Postman tests (public pages, sign-in, librarian, student and admin access, statistics, CSV export, paging) and environments |
| [scripts/backup-db.ps1](../scripts/backup-db.ps1), [scripts/backup-db.sh](../scripts/backup-db.sh) | Database backup |
| [DEPLOYMENT.md](DEPLOYMENT.md), [TESTING.md](TESTING.md) | Deployment steps, e-mail flow test, how to test, bug log |

### What `app.js` does

- Vietnamese messages for the browser's form validation; invalid fields get Bootstrap's `is-invalid`
- Asks for confirmation before archive, discard, cancel reservation, receive return, lock/unlock account, resolve fine, borrow, reserve, issue loan, and marking a copy LOST/DISCARDED
- Locks the submit button while a POST form is being sent
- Search pages keep the selected sort, direction, page size and filters; changing sort or page size searches again
- Tables with 5 or more rows get a quick filter that ignores Vietnamese accents
- Book form: cover image preview; category form: slug generated from the name
- CSV import: file checked (extension, size, columns, rows) before upload
- Password fields: a **Hiện mật khẩu / Ẩn mật khẩu** button (sign-in, register, change password, admin user form)
- Keyboard: `/` jumps to the search box of the page (or to the table quick filter), Esc clears the quick filter
- Banner when the network drops; forms are not sent while offline
- `BookHive.fetchJson()` for pages that call the JSON API

## Needed from Member 2 (templates / CSS)

1. Load the shared script at the end of `<body>` on every page (or once in a shared layout):

   ```html
   <script th:src="@{/js/app.js}" defer></script>
   ```

   Templates on `full---project` that need it: `index.html`, `auth/login.html`, `auth/register.html`, `books/list.html`, `books/detail.html`, `my/loans.html`, `my/reservations.html`, `my/fines.html`, `my/profile.html`, `my/password.html`, `librarian/book-form.html`, `librarian/inventory.html`, `librarian/loans.html`, `librarian/fines.html`, `librarian/authors.html`, `librarian/author-form.html`, `librarian/categories.html`, `librarian/category-form.html`, `librarian/csv.html`, `admin/users.html`, `admin/user-form.html`, `error/generic.html`. (`index-odd.html` looks unused.)
2. Add a **Thống kê** link to `/librarian/dashboard.html` in the menu for librarians and admins.
3. Keep what `app.js` relies on when restyling: the `th:action` URLs (`…/archive`, `…/discard`, `…/cancel`, `…/return`, `…/toggle`, `…/resolve`, `…/copies/{id}/status`, `/my/borrow/{id}`, `/my/reservations/{id}`, `/librarian/loans`, `/librarian/catalog/import`) and the field names `coverUrl`, `name` + `slug` (category form), `file` (CSV), `sort`, `direction`, `size`.
4. Optional: `data-confirm="Câu hỏi?"` on any other form adds a confirmation; `data-match="password"` on a password confirmation field checks that both match; `data-pattern-message="..."` sets the message for a `pattern`; `data-no-filter` on a table turns off its quick filter.

## Suggestions for Member 1 (backend)

1. `CatalogCsvService` accepts CSV files up to 2,000,000 bytes, but Spring's default upload limit is 1 MB. The Dockerfile raises it for Railway; for local runs add to `application.yml`:

   ```yaml
   spring:
     servlet:
       multipart:
         max-file-size: 2MB
         max-request-size: 3MB
   ```

2. The PDF asks the dashboard to show loans over time and popular books. If `/api/stats` (or a new endpoint) also returned loans per month and the most borrowed titles, `dashboard.js` can draw them.
3. The reminder job runs only at 08:00 (`@Scheduled(cron = "0 0 8 * * *")`). Reading the cron from a property, for example `@Scheduled(cron = "${app.mail.cron:0 0 8 * * *}", zone = "Asia/Ho_Chi_Minh")`, lets us test the e-mail flow without waiting for the next morning.
4. The PDF also asks for live stock counts on the book page. A small public JSON endpoint such as `GET /api/books/{id}/availability` would let JavaScript refresh the "available / out of stock" numbers without reloading.
