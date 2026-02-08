<?php
/**
 * Leave API: GET balance, GET history, POST apply. Prorated entitlement and balance tracking.
 */
require_once __DIR__ . '/config.php';

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$action = $_GET['action'] ?? '';

try {
    if ($method === 'GET' && $action === 'balance') {
        $employeeId = $_GET['employee_id'] ?? '';
        $year = (int) ($_GET['year'] ?? date('Y'));
        if ($employeeId === '') {
            jsonError('employee_id required', 400);
            return;
        }
        $emp = db()->prepare('SELECT id, join_date FROM employees WHERE id = ?');
        $emp->execute([$employeeId]);
        $employee = $emp->fetch();
        if (!$employee) {
            jsonError('employee not found', 404);
            return;
        }
        $policies = db()->query('SELECT id, name, days_per_year, carry_forward_max FROM leave_policies')->fetchAll();
        $result = [];
        foreach ($policies as $p) {
            $balance = getOrInitBalance(db(), $employeeId, $year, $employee['join_date'], $p);
            $available = (float) $balance['entitlement'] + (float) $balance['carried_in'] - (float) $balance['used'];
            $result[] = [
                'typeId' => $p['id'],
                'typeName' => $p['name'],
                'entitlement' => (float) $balance['entitlement'],
                'carriedIn' => (float) $balance['carried_in'],
                'used' => (float) $balance['used'],
                'available' => round($available, 2),
            ];
        }
        jsonResponse($result);
        return;
    }

    if ($method === 'GET' && $action === 'history') {
        $employeeId = $_GET['employee_id'] ?? null;
        $sql = 'SELECT la.id, la.employee_id AS employeeId, la.leave_type_id AS leaveTypeId, la.from_date AS fromDate, la.to_date AS toDate, la.days, la.status, p.name AS typeName FROM leave_applications la JOIN leave_policies p ON p.id = la.leave_type_id ORDER BY la.from_date DESC';
        $params = [];
        if ($employeeId !== null && $employeeId !== '') {
            $sql = 'SELECT la.id, la.employee_id AS employeeId, la.leave_type_id AS leaveTypeId, la.from_date AS fromDate, la.to_date AS toDate, la.days, la.status, p.name AS typeName FROM leave_applications la JOIN leave_policies p ON p.id = la.leave_type_id WHERE la.employee_id = ? ORDER BY la.from_date DESC';
            $params[] = $employeeId;
        }
        $stmt = $params ? db()->prepare($sql) : db()->query($sql);
        if ($params) {
            $stmt->execute($params);
        }
        jsonResponse($stmt->fetchAll());
        return;
    }

    if ($method === 'POST' && $action === 'apply') {
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;
        $employeeId = $input['employeeId'] ?? $input['employee_id'] ?? '';
        $leaveTypeId = $input['leaveTypeId'] ?? $input['leave_type_id'] ?? '';
        $fromDate = $input['fromDate'] ?? $input['from_date'] ?? '';
        $toDate = $input['toDate'] ?? $input['to_date'] ?? '';
        if ($employeeId === '' || $leaveTypeId === '' || $fromDate === '' || $toDate === '') {
            jsonError('employeeId, leaveTypeId, fromDate, toDate required', 400);
            return;
        }
        $year = (int) date('Y', strtotime($fromDate));
        $days = workingDaysBetween($fromDate, $toDate);
        if ($days <= 0) {
            jsonError('Invalid date range or zero working days', 400);
            return;
        }
        $emp = db()->prepare('SELECT join_date FROM employees WHERE id = ?');
        $emp->execute([$employeeId]);
        $employee = $emp->fetch();
        if (!$employee) {
            jsonError('employee not found', 404);
            return;
        }
        $policyStmt = db()->prepare('SELECT id, name, days_per_year, carry_forward_max FROM leave_policies WHERE id = ?');
        $policyStmt->execute([$leaveTypeId]);
        $policy = $policyStmt->fetch();
        if (!$policy) {
            jsonError('leave type not found', 404);
            return;
        }
        $balance = getOrInitBalance(db(), $employeeId, $year, $employee['join_date'], $policy);
        $available = (float) $balance['entitlement'] + (float) $balance['carried_in'] - (float) $balance['used'];
        if ($days > $available) {
            jsonError('Insufficient leave balance', 400);
            return;
        }
        db()->beginTransaction();
        try {
            $stmt = db()->prepare('UPDATE leave_balances SET used = used + ? WHERE employee_id = ? AND year = ? AND leave_type_id = ?');
            $stmt->execute([$days, $employeeId, $year, $leaveTypeId]);
            $ins = db()->prepare('INSERT INTO leave_applications (employee_id, leave_type_id, from_date, to_date, days, status) VALUES (?, ?, ?, ?, ?, ?)');
            $ins->execute([$employeeId, $leaveTypeId, $fromDate, $toDate, $days, 'approved']);
            $id = (int) db()->lastInsertId();
            db()->commit();
        } catch (Exception $e) {
            db()->rollBack();
            throw $e;
        }
        jsonResponse([
            'id' => $id,
            'employeeId' => $employeeId,
            'leaveTypeId' => $leaveTypeId,
            'typeName' => $policy['name'],
            'fromDate' => $fromDate,
            'toDate' => $toDate,
            'days' => $days,
            'status' => 'approved',
        ], 201);
        return;
    }

    if ($method === 'GET' && $action === '') {
        jsonError('action required: balance or history', 400);
        return;
    }

    jsonError('Method not allowed', 405);
} catch (PDOException $e) {
    jsonError('Database error: ' . $e->getMessage(), 500);
}

function proratedEntitlement(string $joinDate, array $policy, int $year): float {
    $yearStart = strtotime($year . '-01-01');
    $yearEnd = strtotime($year . '-12-31');
    $join = strtotime($joinDate);
    if ($join > $yearEnd) {
        return 0.0;
    }
    $from = $join > $yearStart ? $join : $yearStart;
    $totalDays = ($yearEnd - $yearStart) / 86400 + 1;
    $workedDays = ($yearEnd - $from) / 86400 + 1;
    $ratio = $totalDays > 0 ? $workedDays / $totalDays : 0;
    return round((float) $policy['days_per_year'] * $ratio, 2);
}

function getOrInitBalance(PDO $pdo, string $employeeId, int $year, string $joinDate, array $policy): array {
    $stmt = $pdo->prepare('SELECT entitlement, carried_in, used FROM leave_balances WHERE employee_id = ? AND year = ? AND leave_type_id = ?');
    $stmt->execute([$employeeId, $year, $policy['id']]);
    $row = $stmt->fetch();
    if ($row) {
        return $row;
    }
    $entitlement = proratedEntitlement($joinDate, $policy, $year);
    $pdo->prepare('INSERT INTO leave_balances (employee_id, year, leave_type_id, entitlement, carried_in, used) VALUES (?, ?, ?, ?, 0, 0)')
        ->execute([$employeeId, $year, $policy['id'], $entitlement]);
    return ['entitlement' => $entitlement, 'carried_in' => 0, 'used' => 0];
}

function workingDaysBetween(string $fromStr, string $toStr): int {
    $from = new DateTime($fromStr);
    $to = new DateTime($toStr);
    if ($to < $from) {
        return 0;
    }
    $count = 0;
    $current = clone $from;
    while ($current <= $to) {
        $d = (int) $current->format('w');
        if ($d !== 0 && $d !== 6) {
            $count++;
        }
        $current->modify('+1 day');
    }
    return $count;
}
