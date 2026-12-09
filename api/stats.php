<?php
require_once 'config.php';

if (!isset($_SESSION['user']) || $_SESSION['user']['role'] !== 'admin') {
    sendResponse(false, 'Admin access required.', [], 403);
}

$userCount     = (int)$pdo->query("SELECT COUNT(*) FROM users WHERE role = 'user'")->fetchColumn();
$totalAccounts = (int)$pdo->query("SELECT COUNT(*) FROM users")->fetchColumn();
$stockRow      = $pdo->query("SELECT COALESCE(SUM(stock), 0) AS total_stock, COUNT(*) AS total_titles FROM books")->fetch();
$topSellers    = $pdo->query("SELECT id, title, course_code, sold, stock FROM books ORDER BY sold DESC, id ASC LIMIT 3")->fetchAll();
$bestSeller    = $topSellers[0] ?? ['title' => 'N/A', 'course_code' => '', 'sold' => 0];

sendResponse(true, 'Stats loaded', [
    'user_count'     => $userCount,
    'total_accounts' => $totalAccounts,
    'total_stock'    => (int)$stockRow['total_stock'],
    'total_titles'   => (int)$stockRow['total_titles'],
    'best_seller'    => $bestSeller,
    'top_sellers'    => $topSellers
]);
?>