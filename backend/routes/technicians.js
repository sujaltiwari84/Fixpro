const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { authMiddleware, requireRole } = require('../middleware/auth');

// Haversine distance formula (km)
const haversine = (lat1, lon1, lat2, lon2) => {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2)**2 + Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLon/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
};

// GET /api/technicians?category=plumbing&lat=19.07&lng=72.87
router.get('/', async (req, res) => {
  const { category, lat, lng } = req.query;
  try {
    let query = `
      SELECT t.*, u.name, u.email, u.phone
      FROM technicians t
      JOIN users u ON t.user_id = u.id
      WHERE t.is_available = 1
    `;
    const params = [];
    if (category) {
      query += ' AND JSON_CONTAINS(t.skills, ?)';
      params.push(JSON.stringify(category));
    }
    const [rows] = await db.query(query, params);

    let results = rows.map(r => ({
      ...r,
      skills: typeof r.skills === 'string' ? JSON.parse(r.skills) : r.skills,
      distance: lat && lng && r.latitude && r.longitude
        ? parseFloat(haversine(parseFloat(lat), parseFloat(lng), r.latitude, r.longitude).toFixed(1))
        : null
    }));

    if (lat && lng) results.sort((a, b) => (a.distance || 999) - (b.distance || 999));

    res.json({ success: true, technicians: results });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// GET /api/technicians/:id
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT t.*, u.name, u.email, u.phone
      FROM technicians t JOIN users u ON t.user_id = u.id
      WHERE t.id = ?`, [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Technician not found' });
    const tech = rows[0];
    tech.skills = typeof tech.skills === 'string' ? JSON.parse(tech.skills) : tech.skills;

    const [reviews] = await db.query(`
      SELECT r.*, u.name as reviewer_name FROM reviews r
      JOIN users u ON r.user_id = u.id
      WHERE r.technician_id = ? ORDER BY r.created_at DESC LIMIT 10`, [req.params.id]);

    res.json({ success: true, technician: tech, reviews });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// PUT /api/technicians/location  (technician updates their live location)
router.put('/location', authMiddleware, requireRole('technician'), async (req, res) => {
  const { latitude, longitude, address } = req.body;
  try {
    await db.query(
      'UPDATE technicians SET latitude=?, longitude=?, address=? WHERE user_id=?',
      [latitude, longitude, address || '', req.user.id]
    );
    res.json({ success: true, message: 'Location updated' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// PUT /api/technicians/availability
router.put('/availability', authMiddleware, requireRole('technician'), async (req, res) => {
  const { is_available } = req.body;
  try {
    await db.query('UPDATE technicians SET is_available=? WHERE user_id=?', [is_available, req.user.id]);
    res.json({ success: true, message: 'Availability updated' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
