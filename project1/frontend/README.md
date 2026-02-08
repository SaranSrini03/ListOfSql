# HR & Leave Management – Frontend

Vanilla HTML, CSS, and JavaScript frontend for employee lifecycle (onboarding to retirement) and leave management with prorated entitlement and automatic carry forward. Can run standalone (localStorage) or connected to MySQL via the PHP API in `api/`.

## Structure

- `index.html` – Single-page app: Dashboard, Employees, Leave, Policies
- `css/style.css` – Layout, components, responsive rules
- `js/api.js` – PHP API client; when backend is reachable, data is read/written from MySQL
- `js/leave-calc.js` – Leave calculation engine (prorated entitlement, carry forward) for standalone mode
- `js/employees.js` – Employee CRUD and lifecycle status
- `js/leave.js` – Leave application, balance view, history
- `js/app.js` – Navigation, dashboard stats, policies table, carry-forward action
- `api/` – PHP endpoints and MySQL schema (see `api/README.md`)

## Features

- **Employee management**: Add/edit employees; status: Onboarding, Active, Resigned, Retired
- **Leave types**: Annual (18 days, carry 6), Sick (12), Casual (6); configurable in code
- **Leave calculation**: Prorated by join date for the year; working days (excludes weekends)
- **Carry forward**: "Run carry forward" simulates year-end and carries unused leave (capped per policy) to next year
- **Dashboard**: Counts by status, recent leave activity
- **Policies**: View leave types and run carry forward

## Run

- **With PHP/MySQL**: Create DB and tables from `api/schema.sql`, set credentials in `api/config.php`, then serve the `frontend` folder (e.g. `php -S localhost:8000` inside `frontend`). Open `http://localhost:8000`. Data is read/written from MySQL.
- **Standalone**: Open `index.html` in a browser (file or any server). Data is stored in `localStorage` when the API is not available.

## Data keys (localStorage)

- `hr_employees` – Employee list
- `hr_employee_id` – Next employee ID
- `hr_leave_policies` – Leave type definitions
- `hr_leave_balances` – Per-employee, per-year balances
- `hr_leave_applications` – Leave applications
- `hr_leave_id` – Next leave application ID
- `hr_last_carry_forward_year` – Last year for which carry forward was run
