<?php
require_once 'config.php';

$action = $_GET['action'] ?? '';
$input  = json_decode(file_get_contents('php://input'), true) ?? [];

if ($action === 'session') {
    if (isset($_SESSION['user'])) {
        sendResponse(true, 'Active session', ['user' => $_SESSION['user']]);
    } else {
        sendResponse(false, 'Not logged in');
    }
}

if ($action === 'register') {
    $name     = trim($input['full_name'] ?? '');
    $email    = trim($input['email'] ?? '');
    $password = $input['password'] ?? '';
    $role     = ($input['role'] ?? 'user') === 'admin' ? 'admin' : 'user';

    if (!$name || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 6) {
        sendResponse(false, 'Please provide full name, valid email, and a password of at least 6 characters.', [], 400);
    }

    if ($role === 'admin' && ($input['admin_code'] ?? '') !== 'DIU2026') {
        sendResponse(false, 'Invalid Admin Authorization Key. Use DIU2026 to register an admin account.', [], 403);
    }

    $stmt = $pdo->prepare("SELECT id FROM users WHERE email = ?");
    $stmt->execute([$email]);
    if ($stmt->fetch()) {
        sendResponse(false, 'This email is already registered.', [], 409);
    }

    $hash = password_hash($password, PASSWORD_DEFAULT);
    $stmt = $pdo->prepare("INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, ?)");
    $stmt->execute([$name, $email, $hash, $role]);

    $userObj = [
        'id'        => (int)$pdo->lastInsertId(),
        'full_name' => $name,
        'email'     => $email,
        'role'      => $role
    ];
    $_SESSION['user'] = $userObj;
    sendResponse(true, 'Registration successful!', ['user' => $userObj]);
}

if ($action === 'login') {
    $email    = trim($input['email'] ?? '');
    $password = $input['password'] ?? '';
    $role     = ($input['role'] ?? 'user') === 'admin' ? 'admin' : 'user';

    $stmt = $pdo->prepare("SELECT id, full_name, email, password_hash, role FROM users WHERE email = ?");
    $stmt->execute([$email]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, $user['password_hash'])) {
        sendResponse(false, 'Invalid email or password.', [], 401);
    }

    if ($user['role'] !== $role) {
        sendResponse(false, "Account role mismatch. Please switch to the '{$user['role']}' login tab.", [], 403);
    }

    unset($user['password_hash']);
    $_SESSION['user'] = $user;
    sendResponse(true, 'Login successful!', ['user' => $user]);
}

if ($action === 'logout') {
    session_destroy();
    sendResponse(true, 'Logged out successfully.');
}

sendResponse(false, 'Invalid auth action.', [], 400);
?>