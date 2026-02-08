<?php
/**
 * Employees API: GET list, POST add, PUT update.
 */
require_once __DIR__ . '/config.php';

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

try {
    if ($method === 'GET') {
        $status = $_GET['status'] ?? null;
        $stmt = db()->query('SELECT id, name, join_date AS joinDate, status FROM employees ORDER BY id');
        $rows = $stmt->fetchAll();
        if ($status !== null && $status !== '') {
            $rows = array_filter($rows, fn($e) => $e['status'] === $status);
        }
        jsonResponse($rows);
        return;
    }

    if ($method === 'POST') {
        $input = json_decode(file_get_contents('php://input'), true) ?: $_POST;
        $name = trim($input['name'] ?? '');
        $joinDate = $input['joinDate'] ?? $input['join_date'] ?? '';
        $status = $input['status'] ?? 'onboarding';
        if ($name === '' || $joinDate === '') {
            jsonError('name and joinDate required', 400);
            return;
        }
        $allowed = ['onboarding', 'active', 'resigned', 'retired'];
        if (!in_array($status, $allowed, true)) {
            $status = 'onboarding';
        }
        $nextId = nextEmployeeId(db());
        $stmt = db()->prepare('INSERT INTO employees (id, name, join_date, status) VALUES (?, ?, ?, ?)');
        $stmt->execute([$nextId, $name, $joinDate, $status]);
        jsonResponse(['id' => $nextId, 'name' => $name, 'joinDate' => $joinDate, 'status' => $status], 201);
        return;
    }

    if ($method === 'PUT') {
        $input = json_decode(file_get_contents('php://input'), true) ?: [];
        $id = $input['id'] ?? $_GET['id'] ?? '';
        $name = isset($input['name']) ? trim($input['name']) : null;
        $joinDate = $input['joinDate'] ?? $input['join_date'] ?? null;
        $status = $input['status'] ?? null;
        if ($id === '') {
            jsonError('id required', 400);
            return;
        }
        $updates = [];
        $params = [];
        if ($name !== null) {
            $updates[] = 'name = ?';
            $params[] = $name;
        }
        if ($joinDate !== null) {
            $updates[] = 'join_date = ?';
            $params[] = $joinDate;
        }
        if ($status !== null && in_array($status, ['onboarding', 'active', 'resigned', 'retired'], true)) {
            $updates[] = 'status = ?';
            $params[] = $status;
        }
        if ($updates === []) {
            jsonError('nothing to update', 400);
            return;
        }
        $params[] = $id;
        $sql = 'UPDATE employees SET ' . implode(', ', $updates) . ' WHERE id = ?';
        $stmt = db()->prepare($sql);
        $stmt->execute($params);
        if ($stmt->rowCount() === 0) {
            jsonError('employee not found', 404);
            return;
        }
        $row = db()->prepare('SELECT id, name, join_date AS joinDate, status FROM employees WHERE id = ?');
        $row->execute([$id]);
        jsonResponse($row->fetch());
        return;
    }

    jsonError('Method not allowed', 405);
} catch (PDOException $e) {
    jsonError('Database error: ' . $e->getMessage(), 500);
}

function nextEmployeeId(PDO $pdo): string {
    $stmt = $pdo->query('SELECT id FROM employees ORDER BY id DESC LIMIT 1');
    $row = $stmt->fetch();
    if (!$row) {
        return 'E1';
    }
    $n = (int) preg_replace('/^E/', '', $row['id']);
    return 'E' . ($n + 1);
}
