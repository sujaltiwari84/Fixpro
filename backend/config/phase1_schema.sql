-- Run this file AFTER the original schema.sql
-- Phase 1 additions

USE fixpro;

-- Add payment fields to bookings
ALTER TABLE bookings
  ADD COLUMN razorpay_order_id VARCHAR(100) DEFAULT NULL,
  ADD COLUMN razorpay_payment_id VARCHAR(100) DEFAULT NULL,
  ADD COLUMN payment_status ENUM('pending','paid','refunded','failed') DEFAULT 'pending',
  ADD COLUMN refund_id VARCHAR(100) DEFAULT NULL;

-- Add verification + notification fields to technicians
ALTER TABLE technicians
  ADD COLUMN verification_status ENUM('pending','verified','rejected') DEFAULT 'pending',
  ADD COLUMN rejection_reason TEXT DEFAULT NULL,
  ADD COLUMN verified_at TIMESTAMP NULL DEFAULT NULL;

-- Notifications table
CREATE TABLE IF NOT EXISTS notifications (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  title      VARCHAR(150) NOT NULL,
  message    TEXT NOT NULL,
  type       ENUM('booking','payment','system','verification') DEFAULT 'system',
  is_read    BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Admin activity log
CREATE TABLE IF NOT EXISTS admin_logs (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  admin_id   INT NOT NULL,
  action     VARCHAR(100) NOT NULL,
  target     VARCHAR(100),
  details    TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (admin_id) REFERENCES users(id)
);

-- OTP required for technician completion confirmation
CREATE TABLE IF NOT EXISTS booking_completion_otps (
  id INT AUTO_INCREMENT PRIMARY KEY,
  booking_id INT NOT NULL,
  otp_hash VARCHAR(255) NOT NULL,
  attempts INT DEFAULT 0,
  expires_at DATETIME NOT NULL,
  consumed_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE
);

-- Seed a default admin user (password: admin123)
INSERT IGNORE INTO users (name, email, phone, password_hash, role)
VALUES ('Admin', 'admin@fixpro.com', '9999999999',
  '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj4J/HS.iK8i', 'admin');
