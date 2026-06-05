const express = require('express');
const router = express.Router();
const db = require('../config/db');

// GET /api/services
router.get('/', async (req, res) => {
  try {
    const { category } = req.query;
    let query = 'SELECT * FROM services';
    const params = [];
    if (category) { query += ' WHERE category = ?'; params.push(category); }
    const [rows] = await db.query(query, params);
    res.json({ success: true, services: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// GET /api/services/categories
router.get('/categories', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT DISTINCT category FROM services');
    res.json({ success: true, categories: rows.map(r => r.category) });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
