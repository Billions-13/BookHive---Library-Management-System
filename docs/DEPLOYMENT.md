# Deploying BookHive to Railway

BookHive runs on Railway as two services in one project: the Spring Boot application, built from the [Dockerfile](../Dockerfile), and a MySQL 8 database. Railway gives the application a public HTTPS domain.

## 0. Before deploying

Deploy only a commit whose CI run is green: open the repository's **Actions** tab and check that the `build`, `js-tests` and `integration` jobs of [ci.yml](../.github/workflows/ci.yml) passed for the commit on `main`. The `integration` job already starts the jar against MySQL with the demo data and runs the Postman collection, so a green run means the release starts and its main flows work. See [TESTING.md](TESTING.md).

## 1. Create the services

1. In Railway, create a project, choose **Deploy from GitHub repo**, and select this repository and the `main` branch. Railway reads [railway.json](../railway.json): it builds the Dockerfile and waits for `/login` to answer before sending traffic.
2. In the same project, add a **MySQL** database service.

## 2. Load the schema and demo data

The application validates the tables at startup (`ddl-auto=validate`); it does not create them.

1. Open the MySQL service, go to **Connect**, and copy the public host, port, user and password.
2. Connect with MySQL Workbench and run, in this order:
   1. [database/schema.sql](../database/schema.sql): creates the `bookhive_db` database and its tables.
   2. [database/seed-data.sql](../database/seed-data.sql): roles, demo accounts and sample data. Run it **once**, on the empty database.
3. Optionally run [database/verify.sql](../database/verify.sql) to check the result.

## 3. Variables of the application service

`${{MySQL.…}}` are Railway reference variables that follow the database service's credentials.

| Variable | Value |
| --- | --- |
| `DB_URL` | `jdbc:mysql://${{MySQL.MYSQLHOST}}:${{MySQL.MYSQLPORT}}/bookhive_db?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=Asia/Ho_Chi_Minh&characterEncoding=UTF-8` |
| `DB_USERNAME` | `${{MySQL.MYSQLUSER}}` |
| `DB_PASSWORD` | `${{MySQL.MYSQLPASSWORD}}` |

The Dockerfile already sets the `prod` profile, HTTPS-only session cookies, the 2 MB CSV upload limit and the Vietnam time zone. Railway provides `PORT`, which [application.yml](../src/main/resources/application.yml) reads. Never commit real passwords: `.env` is ignored by Git.

## 4. Public domain and HTTPS

Under the application service, open **Settings → Networking** and generate a domain. Railway issues the certificate; `server.forward-headers-strategy: framework` keeps redirects on HTTPS.

## 5. Email reminders (optional)

The reminder job (08:00 Vietnam time) e-mails readers whose loans are due within two days or overdue. To turn it on, add `MAIL_ENABLED=true`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME` and `SMTP_PASSWORD`. With Gmail use `smtp.gmail.com`, port `587`, and an App Password instead of the account password. Demo accounts (`@bookhive.example.test`) are skipped on purpose; test with an account registered with a real address.

### Testing the e-mail flow without sending real mail

Use a test inbox such as [Mailtrap Email Testing](https://mailtrap.io/): it accepts every message and shows it in a web inbox instead of delivering it.

1. Create a Mailtrap inbox and copy its SMTP settings (host `sandbox.smtp.mailtrap.io`, port `2525` or `587`, username, password) into the Railway variables above, with `MAIL_ENABLED=true`. Redeploy.
2. Register a reader with any address that does **not** end in `.example.test`, for example `doc.gia.test@gmail.com`, and borrow a book with it.
3. Make that loan due tomorrow so the job picks it up:

   ```sql
   UPDATE bookhive_db.loans l JOIN bookhive_db.users u ON u.id = l.user_id
   SET l.due_date = CURRENT_DATE + INTERVAL 1 DAY
   WHERE u.email = 'doc.gia.test@gmail.com' AND l.status = 'ACTIVE';
   ```

4. After 08:00 (Vietnam time) the next morning, the Mailtrap inbox shows one message per active loan, subject `BookHive loan due date`, and the database has a matching row:

   ```sql
   SELECT n.title, n.message, n.sent_at FROM bookhive_db.notifications n
   JOIN bookhive_db.users u ON u.id = n.user_id
   WHERE u.email = 'doc.gia.test@gmail.com' AND n.type = 'DUE_REMINDER';
   ```

5. Wait for the next run (or restart and wait again): no second e-mail is sent for the same loan and due date. Set the due date to yesterday to check the "overdue" message.

Record the results (screenshots of the inbox and of the query) in the bug log of [TESTING.md](TESTING.md). The job time is fixed in `EmailReminderService`; [INTEGRATION-NOTES.md](INTEGRATION-NOTES.md) suggests making it configurable so the test does not have to wait for 08:00.

## 6. Check the deployment

1. Put the public domain into [docs/postman/BookHive-railway.postman_environment.json](postman/BookHive-railway.postman_environment.json) (`baseUrl`) and run the Postman collection against it, in Postman or with Newman:

   ```powershell
   npx newman run docs/BookHive.postman_collection.json -e docs/postman/BookHive-railway.postman_environment.json
   ```

   Every request has tests; the run must end with 0 failures. Run it again after each redeploy.
2. In the browser, with the demo accounts from the README (password `BookHiveDemo!2026`):
   - [ ] Home page and catalog load over HTTPS
   - [ ] Each role sees only its own pages (a student gets HTTP 403 on `/librarian/loans`, a librarian on `/admin/users`)
   - [ ] Borrow, reserve, return late (a fine appears) and resolve the fine
   - [ ] Receive a batch, change a copy status, import and export CSV
   - [ ] `/librarian/dashboard.html` shows the numbers and the chart
   - [ ] After a redeploy the data is still there
   - [ ] The browser console shows no errors

## 7. Operations

- **Logs:** the application service's **Logs** tab.
- **Restarts:** the `/login` health check and the `ON_FAILURE` restart policy in railway.json.
- **Backup** before the demo and after important changes: copy the MySQL service's public `MYSQLHOST`, `MYSQLPORT` and `MYSQLUSER` into environment variables (or pass `-DbHost`, `-Port`, `-User`) and run [scripts/backup-db.ps1](../scripts/backup-db.ps1) on Windows or [scripts/backup-db.sh](../scripts/backup-db.sh) elsewhere. The dump goes to `backups/bookhive-<date>-<time>.sql`, a folder Git ignores. Restore with `mysql --host=<host> --port=<port> --user=<user> -p < <file>`.
- **Rollback:** redeploy an earlier deployment from the **Deployments** tab.
