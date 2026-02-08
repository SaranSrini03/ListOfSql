-- HR & Leave Management schema for MySQL
-- Create DB then: mysql -u root -p hr_leave < api/schema.sql

CREATE DATABASE IF NOT EXISTS hr_leave;
USE hr_leave;

CREATE TABLE IF NOT EXISTS employees (
    id VARCHAR(32) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    join_date DATE NOT NULL,
    status ENUM('onboarding', 'active', 'resigned', 'retired') NOT NULL DEFAULT 'onboarding',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS leave_policies (
    id VARCHAR(32) PRIMARY KEY,
    name VARCHAR(64) NOT NULL,
    days_per_year DECIMAL(5,2) NOT NULL,
    carry_forward_max INT NOT NULL DEFAULT 0,
    validity_months INT NOT NULL DEFAULT 12
);

INSERT IGNORE INTO leave_policies (id, name, days_per_year, carry_forward_max, validity_months) VALUES
('annual', 'Annual', 18, 6, 6),
('sick', 'Sick', 12, 0, 12),
('casual', 'Casual', 6, 0, 12);

CREATE TABLE IF NOT EXISTS leave_balances (
    employee_id VARCHAR(32) NOT NULL,
    year INT NOT NULL,
    leave_type_id VARCHAR(32) NOT NULL,
    entitlement DECIMAL(6,2) NOT NULL DEFAULT 0,
    carried_in DECIMAL(6,2) NOT NULL DEFAULT 0,
    used DECIMAL(6,2) NOT NULL DEFAULT 0,
    PRIMARY KEY (employee_id, year, leave_type_id),
    FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
    FOREIGN KEY (leave_type_id) REFERENCES leave_policies(id)
);

CREATE TABLE IF NOT EXISTS leave_applications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    employee_id VARCHAR(32) NOT NULL,
    leave_type_id VARCHAR(32) NOT NULL,
    from_date DATE NOT NULL,
    to_date DATE NOT NULL,
    days DECIMAL(5,2) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'approved',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
    FOREIGN KEY (leave_type_id) REFERENCES leave_policies(id)
);
