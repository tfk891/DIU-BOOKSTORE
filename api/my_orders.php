<?php
require_once 'config.php';

if (!isset($_SESSION['user'])) {
    sendResponse(false, 'Please log in to track orders.', [], 401);
}

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    sendResponse(false, 'Method not allowed.', [], 405);
}

$codeFilter = strtoupper(trim($_GET['code'] ?? ''));
$userId     = (int)$_SESSION['user']['id'];

try {
    if ($codeFilter !== '') {
        $stmt = $pdo->prepare("
            SELECT id, order_code, student_id, phone, pickup_location, total_amount, status, created_at
            FROM orders
            WHERE user_id = ? AND UPPER(order_code) = ?
            ORDER BY id DESC
        ");
        $stmt->execute([$userId, $codeFilter]);
    } else {
        $stmt = $pdo->prepare("
            SELECT id, order_code, student_id, phone, pickup_location, total_amount, status, created_at
            FROM orders
            WHERE user_id = ?
            ORDER BY created_at DESC, id DESC
        ");
        $stmt->execute([$userId]);
    }

    $orders = $stmt->fetchAll();

    if (!empty($orders)) {
        $orderIds = array_column($orders, 'id');
        $placeholders = implode(',', array_fill(0, count($orderIds), '?'));

        $sqlItems = "
            SELECT
                oi.order_id,
                oi.quantity,
                oi.unit_price,
                b.title AS book_title,
                b.course_code
            FROM order_items oi
            JOIN books b ON oi.book_id = b.id
            WHERE oi.order_id IN ($placeholders)
            ORDER BY oi.id ASC
        ";
        $stmtItems = $pdo->prepare($sqlItems);
        $stmtItems->execute($orderIds);
        $allItems = $stmtItems->fetchAll();

        $itemsByOrder = [];
        foreach ($allItems as $item) {
            $oid = (int)$item['order_id'];
            $itemsByOrder[$oid][] = [
                'book_title'  => $item['book_title'],
                'course_code' => $item['course_code'],
                'quantity'    => (int)$item['quantity'],
                'unit_price'  => (float)$item['unit_price'],
                'line_total'  => (float)$item['quantity'] * (float)$item['unit_price'],
            ];
        }

        foreach ($orders as &$order) {
            $oid = (int)$order['id'];
            $order['items'] = $itemsByOrder[$oid] ?? [];
        }
        unset($order);
    }

    sendResponse(true, 'Orders loaded', ['orders' => $orders]);
} catch (Exception $e) {
    sendResponse(false, 'Failed to fetch orders: ' . $e->getMessage(), [], 500);
}
?>