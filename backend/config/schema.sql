CREATE DATABASE IF NOT EXISTS fixpro;
USE fixpro;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(100) UNIQUE NOT NULL,
  phone VARCHAR(15) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('user','technician','admin') DEFAULT 'user',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS technicians (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  skills JSON NOT NULL,
  experience_years INT DEFAULT 0,
  bio TEXT,
  profile_photo VARCHAR(255),
  latitude DECIMAL(10,8),
  longitude DECIMAL(11,8),
  address VARCHAR(255),
  is_available BOOLEAN DEFAULT TRUE,
  rating DECIMAL(3,2) DEFAULT 0.00,
  total_jobs INT DEFAULT 0,
  is_verified BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS services (
  id INT AUTO_INCREMENT PRIMARY KEY,
  category VARCHAR(50) NOT NULL,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  base_price DECIMAL(10,2) NOT NULL,
  icon VARCHAR(50)
);

CREATE TABLE IF NOT EXISTS bookings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  booking_ref VARCHAR(20) UNIQUE NOT NULL,
  user_id INT NOT NULL,
  technician_id INT,
  service_id INT NOT NULL,
  issue_description VARCHAR(255),
  scheduled_date DATE NOT NULL,
  scheduled_time VARCHAR(20) NOT NULL,
  address TEXT NOT NULL,
  latitude DECIMAL(10,8),
  longitude DECIMAL(11,8),
  status ENUM('pending','confirmed','in_progress','completed','cancelled') DEFAULT 'pending',
  payment_method ENUM('upi','card','cash') DEFAULT 'cash',
  inspection_fee DECIMAL(10,2) DEFAULT 99.00,
  total_amount DECIMAL(10,2),
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (technician_id) REFERENCES technicians(id),
  FOREIGN KEY (service_id) REFERENCES services(id)
);

CREATE TABLE IF NOT EXISTS reviews (
  id INT AUTO_INCREMENT PRIMARY KEY,
  booking_id INT NOT NULL,
  user_id INT NOT NULL,
  technician_id INT NOT NULL,
  rating INT CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (booking_id) REFERENCES bookings(id),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (technician_id) REFERENCES technicians(id)
);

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

-- Seed services
INSERT IGNORE INTO services (category, name, description, base_price, icon) VALUES
('plumbing', 'Tap Leak Fix', 'Fix dripping or leaking taps', 299, '🔧'),
('plumbing', 'Pipe Burst Repair', 'Emergency pipe burst repair', 599, '🔧'),
('plumbing', 'Drain Unblocking', 'Clear blocked drains', 399, '🔧'),
('plumbing', 'Water Heater Repair', 'Repair or service water heaters', 499, '🔧'),
('plumbing', 'Toilet Flush Repair', 'Fix flush mechanism issues', 349, '🔧'),
('electrical', 'Power Cut Fix', 'Diagnose and fix power issues', 349, '⚡'),
('electrical', 'Fan Repair', 'Ceiling or table fan repair', 299, '⚡'),
('electrical', 'Switch/Socket Repair', 'Fix or replace switches and sockets', 249, '⚡'),
('electrical', 'Light Fitting', 'Install or repair light fixtures', 399, '⚡'),
('electrical', 'AC Wiring', 'AC electrical wiring and connection', 699, '⚡');
