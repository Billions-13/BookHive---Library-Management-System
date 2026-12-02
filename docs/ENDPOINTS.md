# BookHive Endpoints and API Handoff

## Roles and permissions

- `STUDENT` and `LECTURER` can access their account pages, check out available copies when there is no waiting queue, and reserve titles that are out of stock.
- `LIBRARIAN` can add and edit titles, receive stock, manage physical copies, issue loans, process returns, manage fines, and import or export CSV files.
- `ADMIN` has all librarian permissions and can manage accounts. Spring Security enforces permissions on the server.
- Keep `th:action` and `method="post"` on POST forms so Spring Security can handle CSRF protection.

## URLs and methods

Staff access includes `LIBRARIAN` and `ADMIN`.

| URL | Method | Access | Purpose |
| --- | --- | --- | --- |
| `/` | GET | Public | Home page |
| `/books` | GET | Public | Catalog with seven filters, sorting, and page sizes of 10, 20, 50, and 100 |
| `/books/{id}` | GET | Public | Title details, stock availability, and borrow or reserve actions |
| `/register`, `/login` | GET/POST | Public | Registration and sign-in |
| `/logout` | POST | Signed in | Sign out |
| `/my/profile`, `/my/password` | GET/POST | Signed in | Edit a profile or change a password |
| `/my/loans` | GET | Signed in | View current loans and loan history |
| `/my/borrow/{bookId}` | POST | Student or lecturer | Check out an available copy |
| `/my/reservations` | GET | Signed in | View personal reservations |
| `/my/reservations/{bookId}` | POST | Student or lecturer | Reserve a title that is out of stock |
| `/my/reservations/{id}/cancel` | POST | Reservation owner | Cancel a reservation |
| `/my/fines` | GET | Signed in | View personal fines |
| `/librarian/books/new` | GET/POST | Staff | Create a book title |
| `/librarian/books/{id}/edit` | GET/POST | Staff | Edit a book title |
| `/librarian/books/{id}/archive` | POST | Staff | Archive a title once all open transactions have been resolved |
| `/librarian/books/{id}/inventory` | GET | Staff | View batches, physical copies, and their statuses |
| `/librarian/books/{id}/batches` | POST | Staff | Receive stock and generate a unique code for each copy |
| `/librarian/books/{id}/batches/{batchId}/discard` | POST | Staff | Discard a batch once all borrowed or held copies are cleared |
| `/librarian/books/{id}/copies/{copyId}/status` | POST | Staff | Set a copy status to `AVAILABLE`, `DAMAGED`, `LOST`, or `DISCARDED` |
| `/librarian/loans` | GET/POST | Staff | View or issue loans |
| `/librarian/loans/{id}/return` | POST | Staff | Process a return and calculate any late fine |
| `/librarian/fines` | GET | Staff | List fines |
| `/librarian/fines/{id}/resolve` | POST | Staff | Mark a fine as `PAID` or `WAIVED` |
| `/librarian/authors`, `/librarian/categories` | GET | Staff | List records with five filters, sorting, and pagination. Each resource also supports `/new`, `/{id}/edit`, and `/{id}/archive`. |
| `/librarian/catalog/csv` | GET | Staff | Open the CSV import and export page |
| `/librarian/catalog/import` | POST | Staff | Upload a CSV file. A validation error rolls back the import. |
| `/librarian/catalog/export` | GET | Staff | Export the catalog as CSV with safeguards against spreadsheet formula injection |
| `/admin/users` | GET | Admin | List users with five filters, sorting, and pagination |
| `/admin/users/new`, `/admin/users/{id}/edit` | GET/POST | Admin | Create or edit accounts, change roles, and reset passwords |
| `/admin/users/{id}/toggle` | POST | Admin | Enable or disable an account |
| `/api/stats` | GET | Staff | Return JSON statistics for use by Chart.js |
| `/api/v1/stats` | GET | Staff | Versioned dashboard API. The older /api/stats route also works. |
| `/api/v1/books/{id}/availability` | GET | Public | Current available and total physical copies |
| `/books/{id}/cover` | GET | Public | JPEG cover for an active title, or 404 |
| `/librarian/books/archived` | GET | Staff | Browse archived titles |
| `/librarian/books/{id}/restore` | POST | Staff | Restore an archived title and retain its history |
| `/librarian/books/{bookId}/batches/{batchId}/replace` | POST | Staff | Retire old batch and receive replacement copies in one transaction |
| `/librarian/loans/scan/issue`, `/librarian/loans/scan/return` | POST | Staff | Issue and return one scanned copy code |
| `/librarian/catalog/export.json` | GET | Staff | Catalog download as JSON |
| `/my/notifications` | GET | Signed in | Read personal notices and count unread notices |
| `/my/notifications/{id}` | POST | Owner | Set read=true/false |
| `/admin/audit` | GET | Admin | Paginated action history |
| `/health/ready` | GET | Public | Database readiness, 200 or 503 |

The versioned stats response includes integer fields `totalTitles`, `availableCopies`, `borrowedCopies`, `overdueLoans`, and arrays `monthlyLoans` and `popularBooks`. Each series entry has a string `label` and integer `count`. Stock example: `{"availableCopies":2,"totalCopies":5}`. Unknown or archived titles return 404. Versioned protected routes return JSON with 401 for guests and 403 for an unauthorized role. Form endpoints use validated POSTs with session CSRF tokens followed by redirects on success.
