CREATE DATABASE IF NOT EXISTS diu_bookstore CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE diu_bookstore;

CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('user', 'admin') NOT NULL DEFAULT 'user',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS books (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    author VARCHAR(150) NOT NULL,
    course_code VARCHAR(30) NOT NULL,
    category VARCHAR(80) NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    stock INT NOT NULL DEFAULT 0,
    sold INT NOT NULL DEFAULT 0,
    cover_url VARCHAR(255) DEFAULT '',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


CREATE TABLE IF NOT EXISTS orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_code VARCHAR(30) NOT NULL UNIQUE,
    user_id INT NOT NULL,
    student_id VARCHAR(50) NOT NULL,
    phone VARCHAR(30) NOT NULL,
    pickup_location VARCHAR(100) NOT NULL,
    total_amount DECIMAL(10, 2) NOT NULL,
    status ENUM('Pending', 'Ready for Pickup', 'Completed') NOT NULL DEFAULT 'Pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);


CREATE TABLE IF NOT EXISTS order_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    book_id INT NOT NULL,
    quantity INT NOT NULL,
    unit_price DECIMAL(10, 2) NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
);

INSERT INTO books (title, author, course_code, category, price, stock, sold) VALUES
('Programming in ANSI C', 'E. Balagurusamy', 'CSE113', 'CSE', 420.00, 25, 14),
('Engineering Mathematics - I', 'B.S. Grewal', 'MAT101', 'Mathematics', 550.00, 18, 9),
('Fundamentals of Electric Circuits', 'Charles K. Alexander', 'CSE132', 'EEE', 680.00, 15, 7),
('Web Engineering & Modern Stack', 'Roger S. Pressman', 'CSE415', 'CSE', 610.00, 20, 12),
('History of Emergence of Bangladesh', 'Dr. Muntassir Mamoon', 'GED216', 'GED', 320.00, 30, 19);