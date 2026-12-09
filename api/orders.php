<?php
require_once 'config.php';

if (!isset($_SESSION['user']) || $_SESSION['user']['role'] !== 'admin') {
    sendResponse(false, 'Unauthorized: Admin access required.', [], 403);
}

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'PUT') {
    $input = json_decode(file_get_contents('php://input'), true) ?? [];
    $orderId = (int)($input['id'] ?? 0);
    $status  = trim($input['status'] ?? '');

    $allowedStatuses = ['Pending', 'Ready for Pickup', 'Completed'];
    if ($orderId <= 0 || !in_array($status, $allowedStatuses, true)) {
        sendResponse(false, 'Invalid order ID or status value.', [], 400);
    }

    $stmt = $pdo->prepare("UPDATE orders SET status = ? WHERE id = ?");
    $stmt->execute([$status, $orderId]);

    if ($stmt->rowCount() === 0) {
        $check = $pdo->prepare("SELECT id FROM orders WHERE id = ?");
        $check->execute([$orderId]);
        if (!$check->fetch()) {
            sendResponse(false, 'Order not found.', [], 404);
        }
    }

    sendResponse(true, "Order status updated to {$status}.", ['id' => $orderId, 'status' => $status]);
}

if ($method !== 'GET') {
    sendResponse(false, 'Method not allowed.', [], 405);
}

try {
    $sqlOrders = "
        SELECT 
            o.id,
            o.order_code,
            o.user_id,
            o.student_id,
            o.phone,
            o.pickup_location,
            o.total_amount,
            o.status,
            o.created_at,
            u.full_name AS customer_name,
            u.email AS customer_email
        FROM orders o
        JOIN users u ON o.user_id = u.id
        ORDER BY o.created_at DESC, o.id DESC
    ";
    $orders = $pdo->query($sqlOrders)->fetchAll();

    $sqlItems = "
        SELECT 
            oi.order_id,
            oi.book_id,
            oi.quantity,
            oi.unit_price,
            b.title AS book_title,
            b.course_code
        FROM order_items oi
        JOIN books b ON oi.book_id = b.id
        ORDER BY oi.id ASC
    ";
    $allItems = $pdo->query($sqlItems)->fetchAll();

    $itemsByOrder = [];
    $totalBooksSold = 0;

    foreach ($allItems as $item) {
        $oid = (int)$item['order_id'];
        $qty = (int)$item['quantity'];
        $unitPrice = (float)$item['unit_price'];
        $lineTotal = $qty * $unitPrice;

        $totalBooksSold += $qty;

        $itemsByOrder[$oid][] = [
            'book_id'     => (int)$item['book_id'],
            'book_title'  => $item['book_title'],
            'course_code' => $item['course_code'],
            'quantity'    => $qty,
            'unit_price'  => $unitPrice,
            'line_total'  => $lineTotal,
        ];
    }

    $totalEarned = 0.0;
    foreach ($orders as &$order) {
        $oid = (int)$order['id'];
        $order['items'] = $itemsByOrder[$oid] ?? [];
        $totalEarned += (float)$order['total_amount'];
    }
    unset($order);

    sendResponse(true, 'Orders loaded', [
        'orders'  => $orders,
        'summary' => [
            'total_books_sold' => $totalBooksSold,
            'total_earned'     => round($totalEarned, 2),
        ]
    ]);
} catch (Exception $e) {
    sendResponse(false, 'Failed to load orders: ' . $e->getMessage(), [], 500);
}
?>