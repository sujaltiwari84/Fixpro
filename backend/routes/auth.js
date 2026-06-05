const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');

const generateToken = (user) =>
  jwt.sign({ id: user.id, email: user.email, role: user.role, name: user.name },
    process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN });

// POST /api/auth/register
router.post('/register', async (req, res) => {
  const { name, email, phone, password, role = 'user', skills, experience_years, bio, address, latitude, longitude } = req.body;
  if (!name || !email || !phone || !password)
    return res.status(400).json({ success: false, message: 'All fields are required' });

  try {
    const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0)
      return res.status(409).json({ success: false, message: 'Email already registered' });

    const hash = await bcrypt.hash(password, 12);
    const [result] = await db.query(
      'INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)',
      [name, email, phone, hash, role === 'technician' ? 'technician' : 'user']
    );
    const userId = result.insertId;

    if (role === 'technician') {
      if (!skills || !Array.isArray(skills) || skills.length === 0)
        return res.status(400).json({ success: false, message: 'Technician must have at least one skill' });
      await db.query(
        'INSERT INTO technicians (user_id, skills, experience_years, bio, address, latitude, longitude) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [userId, JSON.stringify(skills), experience_years || 0, bio || '', address || '', latitude || null, longitude || null]
      );
    }

    const [users] = await db.query('SELECT id, name, email, role FROM users WHERE id = ?', [userId]);
    const token = generateToken(users[0]);
    res.status(201).json({ success: true, message: 'Registration successful', token, user: users[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password)
    return res.status(400).json({ success: false, message: 'Email and password required' });

  try {
    const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
    if (rows.length === 0)
      return res.status(401).json({ success: false, message: 'Invalid credentials' });

    const user = rows[0];
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch)
      return res.status(401).json({ success: false, message: 'Invalid credentials' });

    let techData = null;
    if (user.role === 'technician') {
      const [tech] = await db.query('SELECT * FROM technicians WHERE user_id = ?', [user.id]);
      if (tech.length > 0) techData = tech[0];
    }

    const token = generateToken(user);
    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: { id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role },
      techData
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// GET /api/auth/me
router.get('/me', require('../middleware/auth').authMiddleware, async (req, res) => {
  try {
    const [rows] = await db.query('SELECT id, name, email, phone, role, created_at FROM users WHERE id = ?', [req.user.id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'User not found' });
    res.json({ success: true, user: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
