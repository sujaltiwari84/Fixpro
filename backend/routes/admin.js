const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { authMiddleware, requireRole } = require('../middleware/auth');
const { sendEmail, templates } = require('../config/mailer');

const admin = [authMiddleware, requireRole('admin')];
const DEFAULT_HOURLY_RATES = { plumbing: 299, electrical: 349 };

// ── DASHBOARD STATS ──────────────────────────────────────────────────────────
// GET /api/admin/stats
router.get('/stats', ...admin, async (req, res) => {
  try {
    const [[users]]     = await db.query("SELECT COUNT(*) as c FROM users WHERE role='user'");
    const [[techs]]     = await db.query('SELECT COUNT(*) as c FROM technicians');
    const [[verified]]  = await db.query("SELECT COUNT(*) as c FROM technicians WHERE verification_status='verified'");
    const [[pending]]   = await db.query("SELECT COUNT(*) as c FROM technicians WHERE verification_status='pending'");
    const [[bookings]]  = await db.query('SELECT COUNT(*) as c FROM bookings');
    const [[completed]] = await db.query("SELECT COUNT(*) as c FROM bookings WHERE status='completed'");
    const [[revenue]]   = await db.query("SELECT COALESCE(SUM(total_amount),0) as c FROM bookings WHERE payment_status='paid'");
    const [[today]]     = await db.query("SELECT COUNT(*) as c FROM bookings WHERE DATE(created_at)=CURDATE()");

    res.json({
      success: true,
      stats: {
        total_users: users.c,
        total_technicians: techs.c,
        verified_technicians: verified.c,
        pending_verification: pending.c,
        total_bookings: bookings.c,
        completed_bookings: completed.c,
        total_revenue: parseFloat(revenue.c).toFixed(2),
        bookings_today: today.c,
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ── BOOKINGS MANAGEMENT ───────────────────────────────────────────────────────
// GET /api/admin/bookings
router.get('/bookings', ...admin, async (req, res) => {
  const { status, page = 1, limit = 20 } = req.query;
  const offset = (page - 1) * limit;
  try {
    let where = status ? `WHERE b.status = '${status}'` : '';
    const [rows] = await db.query(`
      SELECT b.*, s.name as service_name, s.category,
             u.name as customer_name, u.email as customer_email, u.phone as customer_phone,
             u2.name as technician_name, u2.phone as technician_phone,
             t.verification_status
      FROM bookings b
      JOIN services s ON b.service_id = s.id
      JOIN users u ON b.user_id = u.id
      LEFT JOIN technicians t ON b.technician_id = t.id
      LEFT JOIN users u2 ON t.user_id = u2.id
      ${where}
      ORDER BY b.created_at DESC
      LIMIT ? OFFSET ?`, [parseInt(limit), parseInt(offset)]);

    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) as total FROM bookings b ${where}`
    );

    res.json({ success: true, bookings: rows, total, page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// PATCH /api/admin/bookings/:id/assign  — manually assign technician
router.patch('/bookings/:id/assign', ...admin, async (req, res) => {
  const { technician_id } = req.body;
  try {
    const [booking] = await db.query('SELECT * FROM bookings WHERE id = ?', [req.params.id]);
    if (booking.length === 0)
      return res.status(404).json({ success: false, message: 'Booking not found' });

    await db.query(
      'UPDATE bookings SET technician_id = ?, status = "confirmed" WHERE id = ?',
      [technician_id, req.params.id]
    );

    // Notify customer
    const [rows] = await db.query(`
      SELECT b.*, u.email, u.name, u.id as uid,
             u2.name as tname, u2.phone as tphone
      FROM bookings b
      JOIN users u ON b.user_id = u.id
      JOIN technicians t ON t.id = ?
      JOIN users u2 ON t.user_id = u2.id
      WHERE b.id = ?`, [technician_id, req.params.id]);

    if (rows.length > 0) {
      const b = rows[0];
      await sendEmail(b.email,
        templates.technicianAssigned(b.name, b.booking_ref, b.tname, b.tphone, b.scheduled_date, b.scheduled_time)
      );
      await db.query(
        'INSERT INTO notifications (user_id, title, message, type) VALUES (?,?,?,?)',
        [b.uid, 'Technician Assigned', `${b.tname} has been assigned to your booking ${b.booking_ref}`, 'booking']
      );
    }

    await db.query(
      'INSERT INTO admin_logs (admin_id, action, target, details) VALUES (?,?,?,?)',
      [req.user.id, 'assign_technician', `booking:${req.params.id}`, `Assigned tech ${technician_id}`]
    );

    res.json({ success: true, message: 'Technician assigned' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// PATCH /api/admin/bookings/:id/status
router.patch('/bookings/:id/status', ...admin, async (req, res) => {
  const { status } = req.body;
  try {
    await db.query('UPDATE bookings SET status = ? WHERE id = ?', [status, req.params.id]);
    await db.query(
      'INSERT INTO admin_logs (admin_id, action, target, details) VALUES (?,?,?,?)',
      [req.user.id, 'update_status', `booking:${req.params.id}`, `Status → ${status}`]
    );
    res.json({ success: true, message: 'Status updated' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ── TECHNICIAN VERIFICATION ───────────────────────────────────────────────────
// GET /api/admin/technicians
router.get('/technicians', ...admin, async (req, res) => {
  const { status } = req.query;
  try {
    let where = status ? `WHERE t.verification_status = '${status}'` : '';
    const [rows] = await db.query(`
      SELECT t.*, u.name, u.email, u.phone, u.created_at as registered_at
      FROM technicians t JOIN users u ON t.user_id = u.id
      ${where} ORDER BY t.created_at DESC`);
    const parsed = rows.map(r => ({
      ...r,
      skills: typeof r.skills === 'string' ? JSON.parse(r.skills) : r.skills
    }));
    res.json({ success: true, technicians: parsed });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// PATCH /api/admin/technicians/:id/verify
router.patch('/technicians/:id/verify', ...admin, async (req, res) => {
  const { action, reason } = req.body; // action: 'approve' | 'reject'
  try {
    const [rows] = await db.query(`
      SELECT t.*, u.email, u.name FROM technicians t
      JOIN users u ON t.user_id = u.id WHERE t.id = ?`, [req.params.id]);

    if (rows.length === 0)
      return res.status(404).json({ success: false, message: 'Technician not found' });

    const tech = rows[0];

    if (action === 'approve') {
      await db.query(
        "UPDATE technicians SET verification_status='verified', is_verified=1, verified_at=NOW() WHERE id=?",
        [req.params.id]
      );
      await sendEmail(tech.email, templates.verificationApproved(tech.name));
      await db.query(
        'INSERT INTO notifications (user_id, title, message, type) VALUES (?,?,?,?)',
        [tech.user_id, 'Account Verified!', 'Your technician account has been verified. You can now receive job assignments.', 'verification']
      );
    } else {
      await db.query(
        "UPDATE technicians SET verification_status='rejected', rejection_reason=? WHERE id=?",
        [reason || 'Did not meet requirements', req.params.id]
      );
      await sendEmail(tech.email, templates.verificationRejected(tech.name, reason || 'Did not meet requirements'));
    }

    await db.query(
      'INSERT INTO admin_logs (admin_id, action, target, details) VALUES (?,?,?,?)',
      [req.user.id, `tech_${action}`, `technician:${req.params.id}`, reason || '']
    );

    res.json({ success: true, message: `Technician ${action}d successfully` });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ── USERS MANAGEMENT ──────────────────────────────────────────────────────────
// GET /api/admin/users
router.get('/users', ...admin, async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT id, name, email, phone, role, created_at FROM users
      ORDER BY created_at DESC LIMIT 100`);
    res.json({ success: true, users: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ── NOTIFICATIONS ─────────────────────────────────────────────────────────────
// GET /api/admin/notifications/:user_id  (or use authMiddleware for own)
router.get('/notifications', authMiddleware, async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 20',
      [req.user.id]
    );
    await db.query('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [req.user.id]);
    res.json({ success: true, notifications: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// GET /api/admin/notifications/unread-count
router.get('/notifications/unread', authMiddleware, async (req, res) => {
  try {
    const [[{ count }]] = await db.query(
      'SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND is_read = 0',
      [req.user.id]
    );
    res.json({ success: true, count });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ── ADMIN LOGS ────────────────────────────────────────────────────────────────
// GET /api/admin/logs
router.get('/logs', ...admin, async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT l.*, u.name as admin_name FROM admin_logs l
      JOIN users u ON l.admin_id = u.id
      ORDER BY l.created_at DESC LIMIT 50`);
    res.json({ success: true, logs: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// ── SETTINGS ──────────────────────────────────────────────────────────────────
// GET /api/admin/settings/hourly-rates
router.get('/settings/hourly-rates', ...admin, async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT category, base_price FROM services WHERE name = ? AND category IN (?, ?)',
      ['Other (Hourly)', 'plumbing', 'electrical']
    );

    const rates = {
      plumbing: DEFAULT_HOURLY_RATES.plumbing,
      electrical: DEFAULT_HOURLY_RATES.electrical,
    };

    rows.forEach((r) => {
      rates[r.category] = parseFloat(r.base_price || 0);
    });

    res.json({ success: true, rates });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// PUT /api/admin/settings/hourly-rates
router.put('/settings/hourly-rates', ...admin, async (req, res) => {
  const plumbing = Number(req.body?.plumbing);
  const electrical = Number(req.body?.electrical);

  if (!Number.isFinite(plumbing) || plumbing <= 0 || !Number.isFinite(electrical) || electrical <= 0) {
    return res.status(400).json({ success: false, message: 'Rates must be valid positive numbers' });
  }

  try {
    const upsertRate = async (category, price, icon) => {
      const [rows] = await db.query(
        'SELECT id FROM services WHERE category = ? AND name = ? LIMIT 1',
        [category, 'Other (Hourly)']
      );

      if (rows.length > 0) {
        await db.query('UPDATE services SET base_price = ? WHERE id = ?', [price, rows[0].id]);
      } else {
        await db.query(
          'INSERT INTO services (category, name, description, base_price, icon) VALUES (?,?,?,?,?)',
          [category, 'Other (Hourly)', 'Hourly technician booking for unlisted issues', price, icon]
        );
      }
    };

    await upsertRate('plumbing', plumbing, '🔧');
    await upsertRate('electrical', electrical, '⚡');

    await db.query(
      'INSERT INTO admin_logs (admin_id, action, target, details) VALUES (?,?,?,?)',
      [req.user.id, 'update_hourly_rates', 'settings:hourly', `plumbing=${plumbing}, electrical=${electrical}`]
    );

    res.json({ success: true, message: 'Hourly rates updated' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
