<?php
/**
 * Leave policies API: GET list.
 */
require_once __DIR__ . '/config.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    jsonError('Method not allowed', 405);
    exit;
}

try {
    $stmt = db()->query('SELECT id, name, days_per_year AS daysPerYear, carry_forward_max AS carryForwardMax, validity_months AS validityMonths FROM leave_policies ORDER BY id');
    $rows = $stmt->fetchAll();
    jsonResponse($rows);
} catch (PDOException $e) {
    jsonError('Database error: ' . $e->getMessage(), 500);
}
