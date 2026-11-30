# Testing BookHive

Member 3 collects test results and bugs; backend bugs go to Member 1, interface (CSS/template) bugs to Member 2.

## What is tested where

| Level | Tool | Where | Runs in CI |
| --- | --- | --- | --- |
| Browser JavaScript | `node:test` + jsdom | [src/test/js](../src/test/js) | yes (`js-tests`) |
| Spring context with MySQL | JUnit | [src/test/java](../src/test/java) | yes (`integration`) |
| HTTP flows, access rules (student, librarian, admin), CSV export, paging | Postman / Newman | [BookHive.postman_collection.json](BookHive.postman_collection.json) | yes (`integration`) |
| Business scenarios | Manual, in the browser | [TEST_CASES.md](TEST_CASES.md) and the list below | no |

## JavaScript tests

```powershell
cd src/test/js
npm install      # first time only
npm test
```

The tests load HTML shaped like the Thymeleaf templates into jsdom and run the real files from `src/main/resources/static/js`:

- `app-forms.test.mjs`: Vietnamese validation messages, password confirmation, confirmation questions per URL, button lock while sending, offline guard, `fetchJson`, error isolation, show / hide password
- `app-pages.test.mjs`: search options kept after a search, table quick filter, cover preview, category slug, CSV check, the `/` and Esc keys
- `dashboard.test.mjs`: `/librarian/dashboard.html` with a fake `/api/stats` and Chart.js, including a dropped connection

## Postman and Newman

1. Start BookHive with the demo data (`database/seed-data.sql`).
2. In Postman, import the collection and an environment from [docs/postman](postman): `BookHive-local` for `http://localhost:8080`, `BookHive-railway` for the deployed site (set its real domain first).
3. Run the whole collection in order. Each request has tests; the run must end with 0 failed.

The folders sign in as the demo librarian, student and admin in turn and check what each role may open: a student gets HTTP 403 on librarian and admin pages, a librarian gets 403 on `/admin/users`, and the admin can search and filter users and also use the librarian pages.

From the command line:

```powershell
npx newman run docs/BookHive.postman_collection.json -e docs/postman/BookHive-local.postman_environment.json
```

Five wrong passwords in a row lock an account for 15 minutes; the collection uses one wrong attempt per run.

## Continuous integration

[.github/workflows/ci.yml](../.github/workflows/ci.yml) runs on every push to `main`, `full---project` and `feature/**`, and on pull requests:

- `build`: packages the jar.
- `js-tests`: `npm ci && npm test`.
- `integration`: MySQL 8 with the schema and demo data, `mvn verify`, then the Postman collection against the running jar.

Results are in the repository's **Actions** tab; open a failed job to see the step and, for `integration`, the application log printed at the end. Failed Postman checks are also listed as annotations on the run's summary page (request name, check, message).

## Manual checks for the JavaScript features

The pages must load `/js/app.js` (see [INTEGRATION-NOTES.md](INTEGRATION-NOTES.md)).

| # | Steps | Expected |
| --- | --- | --- |
| J1 | Register with every field empty, then with `abc` as e-mail | Browser bubbles in Vietnamese ("Vui lòng nhập thông tin này.", "Email không hợp lệ...") |
| J2 | As librarian, archive a book; press **Cancel**, then archive again and press **OK** | Nothing happens on Cancel; the book is archived on OK |
| J3 | Receive a return, change a copy to LOST, discard a batch | Each asks a Vietnamese question first; DAMAGED does not ask |
| J4 | As student, borrow and reserve a book | A confirmation appears before each request |
| J5 | Search the catalog with sort = Year, 50 rows per page | After the page reloads the selects still show Year / 50; changing the page size reloads immediately |
| J6 | Type `duc` in the quick filter above the loans table | Only rows containing "Đức" remain; the counter shows "Đang hiện x/y dòng" |
| J7 | In the book form, paste a cover URL, then a broken URL | The cover appears; a broken link shows "Không tải được ảnh từ link này." |
| J8 | New category named "Công nghệ thông tin" | Slug becomes `cong-nghe-thong-tin` |
| J9 | Import a `.xlsx` file, then a CSV without the `isbn` column | Rejected before upload with the reason |
| J10 | DevTools → Network → Offline, then submit any form | Yellow banner at the top; the form is not sent; going online hides the banner |
| J11 | Open `/librarian/dashboard.html`, wait one minute | Numbers and chart load; "Cập nhật lúc …" changes after a minute |
| J12 | Double-click any POST button | Only one request is sent; the button shows "Đang xử lý..." |
| J13 | On the sign-in page, type a password and press **Hiện mật khẩu**, then sign in | The password becomes readable and the button reads "Ẩn mật khẩu"; the browser still offers to save the password |
| J14 | On the catalog, press `/`; on the loans page type in the quick filter, then press Esc | `/` puts the cursor in the Title box; Esc empties the filter and shows every row; `/` typed inside a field stays in the field |
| J15 | Open `/librarian/dashboard.html`, switch DevTools → Network to Offline for a minute, then back online | The numbers stay, the status reads "Mất mạng · đang hiện số liệu lúc …", no red error; they reload by themselves once online |

## Test run, 1 December 2026

`full---project` at `2b9bebc` (the same code as `feature/mem3`), run locally with MySQL 8.0.45 loaded from `schema.sql` and `seed-data.sql`, JDK 23 and the `dev` profile.

| Check | Result |
| --- | --- |
| JavaScript tests (`npm test`) | 24 / 24 passed |
| Postman collection with Newman against the local app | 39 requests, 72 checks, 0 failed |
| Every page and static file opened as guest, student, librarian and admin (40 in all) | Each returns 200, or is refused (302 to sign-in, or 403) where the role has no access |
| GitHub Actions on `full---project` | `build`, `js-tests` and `integration` green |

## Bug log

Copy this table into the report and keep one row per problem found.

| ID | Date | Page / feature | Steps to reproduce | Expected | Actual | Severity | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| B01 | 2026-12-01 | All pages except the home page | Open `/books`, `/login` or `/librarian/loans` | The same look as the home page | Only `index.html` links `/css/style.css`; the other templates show unstyled HTML | Medium | Member 2 | Open |
| B02 | 2026-12-01 | Shared JavaScript | View the source of any page except `/librarian/dashboard.html` | `/js/app.js` is loaded | Not loaded, so confirmations, quick filters, the password button and the other `app.js` features do not run (see [INTEGRATION-NOTES.md](INTEGRATION-NOTES.md)) | Medium | Member 2 | Open |
| B03 | 2026-12-01 | Access denied | Sign in as a student and open `/librarian/loans` | A Vietnamese "no permission" page, for example `templates/error/403.html`, which Spring Boot uses automatically | Spring's English "Whitelabel Error Page" (status 403) | Low | Member 1 | Open |
| B04 | 2026-12-01 | Templates pushed to `main` on 30 November | Look for `book-detail.html`, `book-list.html` and `user-profile.html` | In `src/main/resources/templates` and used by the controllers | Added under `BookHive---Library-Management-System-main/src/main/resources/templates/`, outside the application, so they are not used | Medium | Member 2 / Member 1 | Open |
| B05 | 2026-11-30 | Postman collection (CI `integration` job) | Run the collection | Signing out works in every folder | The CSRF token for signing out was read from the home page, which has no POST form, so signing out failed | High | Member 3 | Fixed in `d08dc98` |
