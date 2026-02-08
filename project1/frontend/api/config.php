<?php
/**
 * MySQL connection config. Loads from .env in this directory, then env vars.
 */
(function () {
    $envFile = __DIR__ . '/.env';
    if (!is_readable($envFile)) {
        return;
    }
    $lines = @file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [];
    foreach ($lines as $line) {
        $line = trim($line);
        if ($line === '' || strpos($line, '#') === 0) {
            continue;
        }
        if (strpos($line, '=') === false) {
            continue;
        }
        list($key, $val) = explode('=', $line, 2);
        $key = trim($key);
        $val = trim($val);
        $val = trim($val, '"\'');
        putenv("$key=$val");
        $_ENV[$key] = $val;
    }
})();

define('DB_HOST', getenv('HR_DB_HOST') ?: 'localhost');
define('DB_NAME', getenv('HR_DB_NAME') ?: 'hr_leave');
define('DB_USER', getenv('HR_DB_USER') ?: 'root');
define('DB_PASS', getenv('HR_DB_PASS') ?: '');

function db(): PDO {
    static $pdo = null;
    if ($pdo === null) {
        $dsn = 'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4';
        $pdo = new PDO($dsn, DB_USER, DB_PASS, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);
    }
    return $pdo;
}

function jsonResponse($data, int $code = 200): void {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Access-Control-Allow-Origin: *');
    echo json_encode($data);
}

function jsonError(string $message, int $code = 400): void {
    jsonResponse(['error' => $message], $code);
}
