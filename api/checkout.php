<?php
require_once 'config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    sendResponse(false, 'Method not allowed.', [], 405);
}

if (!isset($_SESSION['user'])) {
    sendResponse(false, 'Please log in to complete checkout.', [], 401);
}

$input      = json_decode(file_get_contents('php://input'), true) ?? [];
$items      = $input['items'] ?? [];
$student_id = trim($input['student_id'] ?? '');
$phone      = trim($input['phone'] ?? '');
$pickup     = trim($input['pickup_location'] ?? 'Knowledge Tower (Smart Campus)');

if (empty($items) || !$student_id || !$phone) {
    sendResponse(false, 'Cart items, Student ID, and Phone are required.', [], 400);
}

try {
    $pdo->beginTransaction();

    $totalAmount = 0;
    $verifiedItems = [];

    $stmtBook = $pdo->prepare("SELECT id, title, price, stock FROM books WHERE id = ? FOR UPDATE");

    foreach ($items as $item) {
        $bookId = (int)($item['id'] ?? 0);
        $qty    = (int)($item['qty'] ?? 0);
        if ($bookId <= 0 || $qty <= 0) continue;

        $stmtBook->execute([$bookId]);
        $book = $stmtBook->fetch();

        if (!$book) {
            throw new Exception("Book ID {$bookId} not found.");
        }
        if ($book['stock'] < $qty) {
            throw new Exception("Insufficient stock for '{$book['title']}'. Available: {$book['stock']}");
        }

        $lineTotal = (float)$book['price'] * $qty;
        $totalAmount += $lineTotal;
        $verifiedItems[] = [
            'book_id' => $bookId,
            'title'   => $book['title'],
            'qty'     => $qty,
            'price'   => (float)$book['price']
        ];
    }

    if (empty($verifiedItems)) {
        throw new Exception("No valid cart items found.");
    }

    $orderCode = 'DIU-' . strtoupper(substr(uniqid(), -6));
    $stmtOrder = $pdo->prepare("
        INSERT INTO orders (order_code, user_id, student_id, phone, pickup_location, total_amount, status)
        VALUES (?, ?, ?, ?, ?, ?, 'Pending')
    ");
    $stmtOrder->execute([$orderCode, $_SESSION['user']['id'], $student_id, $phone, $pickup, $totalAmount]);
    $orderId = $pdo->lastInsertId();

    $stmtItem  = $pdo->prepare("INSERT INTO order_items (order_id, book_id, quantity, unit_price) VALUES (?, ?, ?, ?)");
    $stmtStock = $pdo->prepare("UPDATE books SET stock = stock - ?, sold = sold + ? WHERE id = ?");

    foreach ($verifiedItems as $vItem) {
        $stmtItem->execute([$orderId, $vItem['book_id'], $vItem['qty'], $vItem['price']]);
        $stmtStock->execute([$vItem['qty'], $vItem['qty'], $vItem['book_id']]);
    }

    $pdo->commit();
    sendResponse(true, 'Order placed successfully!', [
        'order_code'   => $orderCode,
        'total_amount' => round($totalAmount, 2),
        'status'       => 'Pending',
        'items'        => $verifiedItems
    ]);

} catch (Exception $e) {
    $pdo->rollBack();
    sendResponse(false, $e->getMessage(), [], 400);
}
?>