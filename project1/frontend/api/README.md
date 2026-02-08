# HR & Leave Management – PHP API (MySQL)

REST-style endpoints that read/write MySQL. The frontend uses these when served over HTTP and the API is reachable.

## Setup

1. Create the database and tables:
   ```bash
   mysql -u root -p < api/schema.sql
   ```
   Or in MySQL: create database `hr_leave`, then run the `CREATE TABLE` and `INSERT` statements from `schema.sql`.

2. Configure credentials in `api/config.php` or via environment variables:
   - `HR_DB_HOST` (default: localhost)
   - `HR_DB_NAME` (default: hr_leave)
   - `HR_DB_USER` (default: root)
   - `HR_DB_PASS` (default: empty)

3. Serve the app so both the frontend and `api/` are under the same origin, e.g.:
   ```bash
   cd frontend
   php -S localhost:8000
   ```
   Then open `http://localhost:8000`. The UI will load employees, leave balance, and history from MySQL.

## Endpoints

- `GET api/employees.php` – List employees (optional `?status=active`).
- `POST api/employees.php` – Add employee. Body: `{ "name", "joinDate", "status"? }`.
- `PUT api/employees.php` – Update employee. Body: `{ "id", "name"?,"joinDate"?,"status"? }`.
- `GET api/policies.php` – List leave policies.
- `GET api/leave.php?action=balance&employee_id=E1&year=2025` – Leave balance for employee.
- `GET api/leave.php?action=history` – All leave applications; add `&employee_id=E1` to filter.
- `POST api/leave.php?action=apply` – Apply leave. Body: `{ "employeeId", "leaveTypeId", "fromDate", "toDate" }`. Server computes working days and checks balance.

All responses are JSON. Errors use HTTP 4xx/5xx and `{ "error": "message" }`.
