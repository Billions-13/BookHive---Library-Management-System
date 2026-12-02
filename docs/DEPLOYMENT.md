# Deploy the integrated BookHive branch on Railway

Use the GitHub **full---project** branch after the updated source has been pushed. It must contain `pom.xml`, `Dockerfile`, `railway.json`, the database scripts and the full `src` tree at its root.

1. Create a Railway project with a **MySQL 8** service and an application service from the GitHub repository. Select the integrated branch and the repository root as the build directory. The Dockerfile builds with Java 17. The application reads Railway’s `PORT` and retains all holdings and uploaded covers in MySQL.
2. Connect MySQL Workbench to the database using Railway’s **Connect** details. For a new demonstration database run `database/schema.sql` then `database/seed-data.sql` once. For an existing BookHive schema run `database/upgrade-covers.sql`. Set the application service variables below. The examples assume the database service is named `MySQL`.
3. Before exposing a seeded demonstration database, rotate the four demonstration passwords. You can start the application locally against the cloud database using its public TCP proxy, sign in as admin, edit the student, lecturer and librarian accounts, then change the admin password under **My library → Profile → Change password**. Use a separate private demo database with fictional data. To disable the remaining seeded accounts that share the local password, use the following scoped statement in that demo database.

   ```sql
   UPDATE bookhive_db.users
   SET enabled = FALSE
   WHERE email LIKE '%@bookhive.example.test'
     AND email NOT IN ('admin@bookhive.example.test','librarian@bookhive.example.test',
                       'lecturer@bookhive.example.test','student@bookhive.example.test');
   ```

4. Check the application logs and its health check. On the application service choose **Settings → Networking → Generate Domain**. Use the application’s HTTPS domain, not the MySQL TCP proxy. Save the real domain as `baseUrl` in the Railway Postman environment and as the live demo in the README. Supply the four distinct test passwords privately to the evaluator.
5. From an unrelated browser session, check the homepage, login for each role, the dashboard and an inventory transaction. Restart the application service and verify that the transaction and book cover still exist. Keep the application and database available during grading.

| Variable | Meaning |
| --- | --- |
| `SPRING_PROFILES_ACTIVE` | `prod` in Railway; set by the Dockerfile |
| `DB_URL` | `jdbc:mysql://${{MySQL.MYSQLHOST}}:${{MySQL.MYSQLPORT}}/bookhive_db?allowPublicKeyRetrieval=true&serverTimezone=Asia/Ho_Chi_Minh&characterEncoding=UTF-8` for Railway’s private MySQL service |
| `DB_USERNAME`, `DB_PASSWORD` | Reference the MySQL user and password; for an existing database use an account with SELECT, INSERT, UPDATE, DELETE on `bookhive_db` |
| `MAIL_ENABLED` | `true` enables SMTP delivery; the in-app reminders also work with email off |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD` | SMTP service connection and credentials |
| `SMTP_FROM` | Verified sender address, defaults to the SMTP username |
| `SMTP_AUTH`, `SMTP_STARTTLS` | Default to `true`; unauthenticated local test sinks can override both |
| `REMINDER_CRON` | Default `0 0 8 * * *` (Asia/Ho_Chi_Minh). A test can temporarily use `0 * * * * *` |
| `LOGGING_FILE_NAME` | Optional log file path. File logging rotates at 10 MB and retains up to seven periods / 70 MB; Railway receives stdout by default. |

### Readiness and email verification

`GET /health/ready` checks the live database and returns 200 on success or 503 on database failure. HTTPS session cookies are enabled in the production container. For a local non-container test of the prod profile over plain HTTP, set `SESSION_COOKIE_SECURE=false` for that test process.

To test reminders, register a reader using a test email address that does not end in `.example.test`, borrow a copy, and set that test loan due tomorrow in the disposable database. Point SMTP at a sandbox inbox. On the next scheduled run check the message, the reader's notification page and the `sent_at` column. A repeated run for the same reminder does not resend a successful delivery. A later change from due soon to overdue generates a separate notice. SMTP failures keep the notice available for a later retry.

### Operations

Use Railway logs and `/health/ready` to monitor service health. [backup-db.ps1](../scripts/backup-db.ps1) and [backup-db.sh](../scripts/backup-db.sh) export MySQL data. Select a previous successful deployment for application rollback. Keep database backups for schema changes. The local PowerShell launch instructions are in the root README.
