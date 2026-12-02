# 🐝 BookHive – University Library Management System

## 1. Project Overview

BookHive is a full-stack web application designed to manage university library operations, including book catalogs, physical inventory, borrowing, returning, reservations, overdue fines, and user management.

The application provides a user-friendly, responsive, and nature-inspired interface that allows students, lecturers, librarians, and administrators to access library services efficiently.

BookHive combines modern web technologies, secure authentication, database management, and interactive user interface features into a complete library management system.

![BookHive Homepage](docs/images/home.png)

## 2. Main Features

### Authentication and Authorization

- User registration and login.
- Secure password management.
- Role-based access control.
- Four user roles: Student, Lecturer, Librarian, and Admin.
- Account management and password modification.
- Temporary account lockout after five consecutive failed login attempts.
- Server-side authorization and CSRF protection.

### Book Catalog

- Browse available books.
- Search books by multiple criteria.
- Advanced filtering and sorting.
- Pagination with configurable page sizes.
- Detailed book information.
- Custom book cover images.
- Real-time book availability information.
- Browser-based saved search filters.
- Book management for authorized staff.

### Library Inventory Management

- Manage physical book copies.
- Add new books and inventory batches.
- Update book conditions.
- Replace inventory batches.
- Generate unique identification codes for book copies.
- Generate and print Code 128 barcodes.
- Support barcode-based circulation.
- Archive and restore book titles.

### Borrowing and Returning

- Borrow available books.
- Return borrowed books.
- Track active and historical loans.
- Automatically calculate borrowing deadlines.
- Monitor overdue books.
- Calculate overdue fines.
- Manage paid and waived fines.
- Apply borrowing limits based on user roles.

### Reservation System

- Reserve unavailable books.
- Join waiting lists.
- Automatically allocate returned books to waiting readers.
- Collect reserved books within the reservation period.
- Cancel reservations.
- Track reservation status.

### Dashboard and Statistics

- Total library holdings.
- Available and borrowed books.
- Overdue loan statistics.
- Monthly borrowing statistics.
- Most frequently borrowed books.
- Interactive charts and accessible data tables.

![BookHive Dashboard](docs/images/dashboard.png)

### Data Import and Export

- Import book information from CSV files.
- Export book catalogs in CSV format.
- Export book catalogs in JSON format.
- Validate imported data.
- Prevent invalid or duplicate records.
- Support transactional rollback when an import fails.

### Notifications

- In-application notifications.
- Upcoming due-date reminders.
- Overdue book notifications.
- Scheduled email reminders through SMTP configuration.

### Administration

- Manage user accounts.
- Assign user roles.
- Enable or disable user accounts.
- Monitor library activities.
- Access audit history.
- Manage library resources and operations.

## 3. Enhanced User Interface

BookHive features a custom visual identity inspired by bees, books, and nature.

The enhanced interface includes:

- Responsive layouts for desktop, tablet, and mobile devices.
- Custom BookHive branding.
- Nature-inspired colors and illustrations.
- Customized book cover images.
- Improved navigation and visual consistency.
- Improved spacing between pagination controls.
- Custom mouse cursor icons.
- Animated falling green leaves in the background.
- Interactive buttons and hover effects.
- Accessible and user-friendly navigation.

### Custom Mouse Cursor

| Cursor | Function |
|---|---|
| 🐝 | Normal navigation |
| 🍯 | Clickable elements |
| 🪶 | Text input fields |

The animated background and custom cursors enhance the visual experience without changing the core library functionality.

## 4. Technologies Used

### Frontend

- HTML5
- CSS3
- JavaScript
- Thymeleaf
- Chart.js 4.4.6
- JsBarcode 3.12.1
- CSS Animations
- Responsive Web Design

### Backend

- Java 17
- Spring Boot 4.1.2
- Spring MVC
- Spring Security
- Spring Data JPA
- Hibernate
- JDBC
- Spring Boot Mail
- Apache Maven

### Database

- MySQL 8
- SQL
- Relational Database Design
- Database Transactions

### Testing and Deployment

- JUnit
- JavaScript Testing
- Postman
- Newman
- GitHub Actions
- Railway
- Docker (optional)
- Git and GitHub

## 5. System Architecture

BookHive follows a layered architecture based on the Model-View-Controller (MVC) pattern.

- Presentation Layer: HTML, CSS, JavaScript, and Thymeleaf.
- Controller Layer: Handles HTTP requests and responses.
- Service Layer: Processes business logic and library operations.
- Repository Layer: Manages database access.
- Database Layer: Stores persistent application data in MySQL.

```text
User / Web Browser
        |
        v
HTML / CSS / JavaScript / Thymeleaf
        |
        v
Spring MVC Controllers
        |
        v
Service Layer
        |
        v
Repository Layer
        |
        v
MySQL Database
```

## 6. Project Structure

```text
BookHive/
├── .github/
├── .mvn/
├── database/
│   ├── schema.sql
│   ├── seed-data.sql
│   ├── upgrade-covers.sql
│   ├── verify.sql
│   ├── database-design.md
│   ├── catalog_sources.csv
│   └── erd.png
├── docs/
│   ├── images/
│   ├── DEPLOYMENT.md
│   ├── ENDPOINTS.md
│   ├── TESTING.md
│   └── TEST_CASES.md
├── scripts/
├── src/
│   ├── main/
│   │   ├── java/com/bookhive/
│   │   └── resources/
│   │       ├── static/
│   │       │   ├── css/
│   │       │   ├── js/
│   │       │   └── images/
│   │       ├── templates/
│   │       ├── application.yml
│   │       ├── application-dev.yml
│   │       └── application-prod.yml
│   └── test/
├── .env.example
├── .gitignore
├── Dockerfile
├── railway.json
├── mvnw
├── mvnw.cmd
├── pom.xml
├── LICENSE
└── README.md
```

## 7. Database Design

BookHive uses a relational MySQL database to manage library resources, users, and transactions.

The supplied database contains:

- 15 database tables.
- 108 database columns.
- 121 book titles.
- 370 physical book copies.
- Sample user accounts.
- Sample borrowing and reservation records.

The database manages information related to:

- Users and roles.
- Books, authors, and categories.
- Physical book copies.
- Inventory batches.
- Loans and returns.
- Reservations.
- Overdue fines.
- Notifications.
- Audit records.
- Uploaded book covers.

### Entity Relationship Diagram

![Database ER Diagram](database/erd.png)

More information is available in:

- [Database Design](database/database-design.md)
- [Database Schema](database/schema.sql)
- [Sample Data](database/seed-data.sql)
- [Database Verification](database/verify.sql)

## 8. Installation and Setup

### Prerequisites

Before running the application, make sure the following software is installed:

- Java Development Kit (JDK) 17
- MySQL Server 8.0.16 or later
- MySQL Workbench
- Git
- Visual Studio Code or another Java IDE

The project includes a Maven Wrapper, so a separate Maven installation is not required.

Node.js and npm are required for JavaScript and Newman tests.

### Step 1: Open the Project

Clone or download the repository from GitHub.

Open the project folder containing `pom.xml` in Visual Studio Code.

Open a terminal in the project directory.

Verify the Java installation:

```powershell
java -version
```

### Step 2: Configure MySQL

Start the MySQL Server and open MySQL Workbench.

For a new database, execute the following SQL files in order:

```text
database/schema.sql
database/seed-data.sql
```

These scripts create the default BookHive database, tables, and sample data.

Use the following command to verify the database:

```sql
USE bookhive_db;

SHOW TABLES;

SELECT COUNT(*) FROM books;
```

The `database/verify.sql` file provides additional verification queries.

For an existing BookHive database, do not import the seed data again.

If the existing schema does not support uploaded book covers, execute:

```text
database/upgrade-covers.sql
```

Make sure the SQL script targets the correct database before executing it.

### Step 3: Configure the Application Environment

Create a local MySQL application account or use an existing account with the required database permissions.

Example:

```sql
CREATE USER 'bookhive_app'@'localhost'
IDENTIFIED BY 'your_local_password';

GRANT SELECT, INSERT, UPDATE, DELETE
ON bookhive_db.*
TO 'bookhive_app'@'localhost';
```

Create a local `.env` file from `.env.example`.

```powershell
if (-not (Test-Path .env)) {
    Copy-Item .env.example .env
}
```

Open the `.env` file and configure the database connection:

```properties
SPRING_PROFILES_ACTIVE=dev

DB_URL=jdbc:mysql://localhost:3306/bookhive_db?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=Asia/Ho_Chi_Minh

DB_USERNAME=bookhive_app
DB_PASSWORD=your_local_password

MAIL_ENABLED=false
SMTP_HOST=
SMTP_PORT=587
SMTP_USERNAME=
SMTP_PASSWORD=
SMTP_FROM=
```

Replace the database username and password with your local MySQL credentials.

If you are using an existing database with a different name, update `DB_URL` accordingly.

Do not upload the `.env` file to GitHub.

### Step 4: Build the Application

Run the following command in PowerShell:

```powershell
.\mvnw.cmd clean package -DskipTests
```

Wait until the terminal displays:

```text
BUILD SUCCESS
```

### Step 5: Run the Application

Start the Spring Boot application:

```powershell
.\mvnw.cmd spring-boot:run
```

Keep the terminal open while using the application.

### Step 6: Access the Website

Open a web browser and visit:

http://localhost:8080

If port 8080 is already occupied, add the following configuration to `.env`:

```properties
PORT=8081
```

Restart the application and visit:

http://localhost:8081

## 9. Demonstration Accounts

The following accounts are included in the local demonstration database.

| Role | Email |
|---|---|
| Student | student@bookhive.example.test |
| Lecturer | lecturer@bookhive.example.test |
| Librarian | librarian@bookhive.example.test |
| Admin | admin@bookhive.example.test |

Default local demonstration password:

```text
BookHiveDemo!2026
```

These accounts are intended for local testing and academic demonstrations only.

Default passwords must be changed before deploying the application publicly.

## 10. User Roles and Permissions

| Function | Student | Lecturer | Librarian | Admin |
|---|---|---|---|---|
| Browse book catalog | Yes | Yes | Yes | Yes |
| Search and filter books | Yes | Yes | Yes | Yes |
| Manage personal profile | Yes | Yes | Yes | Yes |
| Borrow books as a reader | Yes | Yes | — | — |
| Reserve books as a reader | Yes | Yes | — | — |
| Manage books | No | No | Yes | Yes |
| Manage inventory | No | No | Yes | Yes |
| Process circulation | No | No | Yes | Yes |
| Manage fines | No | No | Yes | Yes |
| Manage users and roles | No | No | No | Yes |
| Access administrative audit history | No | No | No | Yes |

### Borrowing Policies

| User Role | Maximum Active Loans | Borrowing Period |
|---|---:|---:|
| Student | 5 books | 14 days |
| Lecturer | 10 books | 30 days |

Additional policies:

- Reservation collection period: 2 days.
- Overdue fine: 2,000 VND per day.
- Returned books are allocated to waiting readers according to queue order.

## 11. Security

BookHive implements security mechanisms to protect user accounts and library information.

- Spring Security authentication.
- Role-based authorization.
- Secure password hashing.
- CSRF protection.
- Input validation.
- Account lockout after repeated failed login attempts.
- Protected administrative routes.
- Environment-based database credentials.
- Audit history.
- Database transaction management.
- Secure session cookies in production.

Sensitive configuration files and generated build files are excluded from version control through `.gitignore`.

## 12. Testing

### Java Tests

Run the Maven test suite:

```powershell
.\mvnw.cmd clean verify
```

Use a separate disposable MySQL database with the required schema and seed data for integration testing.

### JavaScript Tests

```powershell
Push-Location src/test/js

npm ci

npm test

Pop-Location
```

### API and HTTP Tests

With the application running locally, execute:

```powershell
npx --yes newman@6 run docs/BookHive.postman_collection.json -e docs/postman/BookHive-local.postman_environment.json
```

Testing covers:

- Authentication and authorization.
- Book catalog operations.
- Search and filtering.
- Inventory management.
- Borrowing and returning.
- Reservations.
- Overdue fines.
- CSV import and export.
- Dashboard functionality.
- Responsive interface behavior.
- Database consistency.

Additional testing information:

- [Testing Documentation](docs/TESTING.md)
- [Test Cases](docs/TEST_CASES.md)
- [API Endpoints](docs/ENDPOINTS.md)

## 13. Production Build

Generate an executable JAR file:

```powershell
.\mvnw.cmd clean package -DskipTests
```

The generated application is located at:

```text
target/bookhive-0.0.1-SNAPSHOT.jar
```

Run the packaged application:

```powershell
java -jar target/bookhive-0.0.1-SNAPSHOT.jar
```

## 14. Deployment

BookHive includes deployment configuration for Railway.

Production deployment supports:

- GitHub repository integration.
- Java application hosting.
- MySQL database hosting.
- Environment variables.
- HTTPS connections.
- Persistent database storage.
- Application health checks.
- SMTP email configuration.

### Public Demo

Public deployment URL: Pending verification.

Local demonstration:

http://localhost:8080

### Health Check

```text
GET /health/ready
```

For detailed deployment instructions, refer to:

[Deployment Documentation](docs/DEPLOYMENT.md)

## 15. Responsive Design

The application supports different screen sizes, including:

- Desktop computers.
- Laptops.
- Tablets.
- Mobile devices.

The responsive interface provides adaptive navigation, readable content, accessible controls, and scrollable data tables.

![BookHive Mobile Interface](docs/images/mobile.jpg)

## 16. Team Contributions

BookHive was developed collaboratively by a team of three members.

| Member | Responsibilities |
|---|---|
| Member 1 | Java backend, database design, HTML, Thymeleaf, and core library management functionality |
| Member 2 | CSS, responsive design, visual identity, illustrations, animations, and user interface improvements |
| Member 3 | JavaScript, interactive functionality, integration testing, hosting configuration, and deployment |

All components are integrated into the final BookHive application.

## 17. Documentation

| Document | Description |
|---|---|
| [Database Design](database/database-design.md) | Database structure and relationships |
| [ER Diagram](database/erd.png) | Entity relationship diagram |
| [API Endpoints](docs/ENDPOINTS.md) | Application routes and endpoints |
| [Testing](docs/TESTING.md) | Testing instructions |
| [Test Cases](docs/TEST_CASES.md) | Functional testing scenarios |
| [Deployment](docs/DEPLOYMENT.md) | Production hosting instructions |
| [Catalog Sources](database/catalog_sources.csv) | Book data references |

## 18. Assets and Acknowledgments

BookHive uses custom visual assets, book cover images, and nature-inspired illustrations to create a consistent user experience.

Third-party technologies and resources include:

- Spring Boot
- Thymeleaf
- MySQL
- Chart.js
- JsBarcode

Original project photograph reference:

- [Pexels Photograph 590493](https://www.pexels.com/photo/590493/)

Third-party license notices are included with the corresponding local libraries.

Published book information is attributed in `database/catalog_sources.csv`.

Sample university course packs and circulation records are fictional data intended for academic demonstrations.

## 19. License

See the [LICENSE](LICENSE) file for project licensing information.

---

**BookHive – University Library Management System**

An academic full-stack web development project designed to make university library management more efficient, accessible, and enjoyable.

🐝 BookHive – Where Knowledge Comes Together.