<?php
require_once 'config.php';

$method = $_SERVER['REQUEST_METHOD'];
$input  = json_decode(file_get_contents('php://input'), true) ?? [];

function requireAdmin() {
    if (!isset($_SESSION['user']) || $_SESSION['user']['role'] !== 'admin') {
        sendResponse(false, 'Unauthorized: Admin privileges required.', [], 403);
    }
}

if ($method === 'GET') {
    $stmt = $pdo->query("SELECT * FROM books ORDER BY id DESC");
    sendResponse(true, 'Books loaded', ['books' => $stmt->fetchAll()]);
}

if ($method === 'POST') {
    requireAdmin();
    $title       = trim($input['title'] ?? '');
    $author      = trim($input['author'] ?? '');
    $course_code = strtoupper(trim($input['course_code'] ?? ''));
    $category    = trim($input['category'] ?? 'CSE');
    $price       = (float)($input['price'] ?? 0);
    $stock       = (int)($input['stock'] ?? 0);

    if (!$title || !$author || !$course_code || $price <= 0 || $stock < 0) {
        sendResponse(false, 'Please fill in all required book fields properly.', [], 400);
    }

    $stmt = $pdo->prepare("INSERT INTO books (title, author, course_code, category, price, stock, sold) VALUES (?, ?, ?, ?, ?, ?, 0)");
    $stmt->execute([$title, $author, $course_code, $category, $price, $stock]);

    sendResponse(true, 'Book added to catalog!', ['id' => (int)$pdo->lastInsertId()]);
}

if ($method === 'PUT') {
    requireAdmin();
    $id          = (int)($input['id'] ?? 0);
    $title       = trim($input['title'] ?? '');
    $author      = trim($input['author'] ?? '');
    $course_code = strtoupper(trim($input['course_code'] ?? ''));
    $category    = trim($input['category'] ?? '');
    $price       = (float)($input['price'] ?? 0);
    $stock       = (int)($input['stock'] ?? 0);

    if (!$id || !$title || !$author || !$course_code || $price <= 0 || $stock < 0) {
        sendResponse(false, 'Invalid book data provided.', [], 400);
    }

    $stmt = $pdo->prepare("UPDATE books SET title=?, author=?, course_code=?, category=?, price=?, stock=? WHERE id=?");
    $stmt->execute([$title, $author, $course_code, $category, $price, $stock, $id]);

    sendResponse(true, 'Book updated successfully!');
}

if ($method === 'DELETE') {
    requireAdmin();
    $id = (int)($_GET['id'] ?? 0);
    if (!$id) {
        sendResponse(false, 'Book ID required.', [], 400);
    }

    $stmt = $pdo->prepare("DELETE FROM books WHERE id = ?");
    $stmt->execute([$id]);

    sendResponse(true, 'Book deleted from system.');
}

sendResponse(false, 'Method not allowed.', [], 405);
?>