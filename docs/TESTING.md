# Testing BookHive

Member 3 collects test results and bugs; backend bugs go to Member 1, interface (CSS/template) bugs to Member 2.

## What is tested where

| Level | Tool | Where | Runs in CI |
| --- | --- | --- | --- |
| Browser JavaScript | `node:test` + jsdom | [src/test/js](../src/test/js) | yes (`js-tests`) |
| Spring context with MySQL | JUnit | [src/test/java](../src/test/java) | yes (`integration`) |
| HTTP flows, access rules, CSV export, paging | Postman / Newman | [BookHive.postman_collection.json](BookHive.postman_collection.json) | yes (`integration`) |
| Business scenarios | Manual, in the browser | [TEST_CASES.md](TEST_CASES.md) and the list below | no |

## JavaScript tests

```powershell
cd src/test/js
npm install      # first time only
npm test
```

The tests load HTML shaped like the Thymeleaf templates into jsdom and run the real files from `src/main/resources/static/js`:

- `app-forms.test.mjs`: Vietnamese validation messages, password confirmation, confirmation questions per URL, button lock while sending, offline guard, `fetchJson`, error isolation
- `app-pages.test.mjs`: search options kept after a search, table quick filter, cover preview, category slug, CSV check
- `dashboard.test.mjs`: `/librarian/dashboard.html` with a fake `/api/stats` and Chart.js

## Postman and Newman

1. Start BookHive with the demo data (`database/seed-data.sql`).
2. In Postman, import the collection and an environment from [docs/postman](postman): `BookHive-local` for `http://localhost:8080`, `BookHive-railway` for the deployed site (set its real domain first).
3. Run the whole collection in order. Each request has tests; the run must end with 0 failed.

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

## Bug log

Copy this table into the report and keep one row per problem found.

| ID | Date | Page / feature | Steps to reproduce | Expected | Actual | Severity | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| B01 | | | | | | High / Medium / Low | Member 1 / 2 / 3 | Open / Fixed / Won't fix |
