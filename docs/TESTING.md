# Testing BookHive

Use a disposable MySQL 8 database containing the supplied schema and seed. Java service integration tests run with transaction rollback. The Newman collection signs in as sample users. A login test intentionally makes one invalid login attempt.

| Suite | Run from the repository root |
| --- | --- |
| Java 17 and MySQL | `.\mvnw.cmd clean verify` |
| JavaScript | In `src/test/js`, run `npm ci` then `npm test` |
| HTTP contracts | Run the app, then `npx newman@6 run docs/BookHive.postman_collection.json -e docs/postman/BookHive-local.postman_environment.json` |
| Isolation, integration and browser scenarios | Use the checks below and [TEST_CASES.md](TEST_CASES.md) on a separate database |

### Circulation and inventory

1. Create a title, upload a PNG, and confirm its JPEG cover opens on the details page. Try an invalid image and confirm the title is not saved.
2. Receive one copy. Open the title in two reader sessions and submit both checkouts. Confirm only one succeeds and availability is zero.
3. Queue the other reader. Try archiving the title and replacing the borrowed batch; each action must fail and the original batch must remain intact.
4. Return the copy. Confirm the waiting reader sees **Collect held copy** and other readers cannot collect or cancel it.
5. Backdate the loan in the disposable database and process the return. The unpaid fine increases by 2,000 VND per late day. After payment or waiver its historical record remains.
6. Receive a replacement batch after returns. Old codes stay discarded and new codes are distinct. Print Code 128 labels, scan one for a loan and return that exact copy.
7. Archive and restore a title. Its historical transactions and copy codes survive.
8. Disable another staff user while their browser is signed in. The next protected request requires sign-in. Change their role to lecturer and verify staff pages return 403.

### Search, imports, dashboards and email

- Check each main list with multiple filters, two sort columns, page sizes 10/20/50/100, navigation and saved filters. The current range and total should match the result set.
- Import a UTF-8 CSV with a quoted comma, then a file with a duplicate ISBN on its second row. The first file succeeds. The second file inserts zero books. Check both CSV and JSON exports.
- Check the dashboard cards, six calendar-month data points, five popular titles with the supplied seed, accessible tables, offline feedback and manual refresh.
- Use a local SMTP sink or sandbox inbox and the reminder procedure in [DEPLOYMENT.md](DEPLOYMENT.md). Verify delivery, no repeat of a successful reminder, notice ownership and mark-read.
- Open the catalog and dashboard at 1920×1080, 768×1024 and 375×667. On the phone open the hamburger menu, search, save filters and inspect the independently scrollable results table.
- Check staff and admin authorization, direct URLs, CSRF failures, duplicate sign-up, password confirmation and recovery from invalid forms. Screenshots in the root README come from the running application.

### Verified integrated build

The packaged source passed Maven on JDK 17 with MySQL Community Server 8.0.46 (12 Java tests), 25 Node.js tests, and all 72 assertions in the Postman collection with the production profile over local HTTP. Chromium also exercised search, saved filters, responsive navigation, three live dashboard charts and barcode rendering at all three specified sizes. HTTP sessions verified the last-copy and reader-quota races, FIFO pickup, exact-copy checkout, rollback of a batch/import, a three-day fine of 6,000 VND, server-side access revocation, and delivery/deduplication against a local SMTP inbox. Hosted HTTPS, delivery through the team's external mail provider and a physical barcode scanner require that deployment or device.
