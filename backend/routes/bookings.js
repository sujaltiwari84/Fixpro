const express = require('express');
const router = express.Router();
const db = require('../config/db');
const crypto = require('crypto');
const { authMiddleware, requireRole } = require('../middleware/auth');
const { sendEmail, templates } = require('../config/mailer');

const genRef = () => 'FP-' + Math.random().toString(36).substr(2, 6).toUpperCase();
const DEFAULT_HOURLY_RATES = { plumbing: 299, electrical: 349 };
const OTP_EXPIRY_MINUTES = 10;
const OTP_MAX_ATTEMPTS = 5;

const hashOtp = (otp) => {
  const secret = process.env.OTP_SECRET || process.env.JWT_SECRET || 'fixpro-otp-secret';
  return crypto.createHash('sha256').update(`${otp}:${secret}`).digest('hex');
};

const getTechnicianIdByUser = async (userId) => {
  const [rows] = await db.query('SELECT id FROM technicians WHERE user_id = ? LIMIT 1', [userId]);
  return rows.length > 0 ? rows[0].id : null;
};

const completeBookingSideEffects = async (bookingId) => {
  const [rows] = await db.query(`
    SELECT b.*, u.email, u.name, u.id as uid, s.name as service_name
    FROM bookings b JOIN users u ON b.user_id=u.id
    JOIN services s ON b.service_id=s.id WHERE b.id=?`, [bookingId]);

  if (rows.length > 0) {
    const b = rows[0];
    await sendEmail(b.email,
      templates.jobCompleted(b.name, b.booking_ref, b.service_name, b.total_amount)
    );
    await db.query(
      'INSERT INTO notifications (user_id, title, message, type) VALUES (?,?,?,?)',
      [b.uid, 'Job Completed', `Your ${b.service_name} job is complete. Please rate your experience.`, 'booking']
    );
  }
};

// POST /api/bookings
router.post('/', authMiddleware, requireRole('user'), async (req, res) => {
  const { service_id, technician_id, issue_description, scheduled_date,
    scheduled_time, address, latitude, longitude, payment_method,
    is_hourly_other, requested_hours, category, custom_issue } = req.body;
  if (!scheduled_date || !scheduled_time || !address)
    return res.status(400).json({ success: false, message: 'Missing required fields' });
  if (!service_id && !is_hourly_other)
    return res.status(400).json({ success: false, message: 'Service is required' });

  try {
    let selectedService = null;
    let resolvedServiceId = service_id || null;
    let serviceFee = 0;
    let finalIssue = issue_description || '';

    if (is_hourly_other) {
      const allowed = ['plumbing', 'electrical'];
      const cat = String(category || '').toLowerCase();
      if (!allowed.includes(cat)) {
        return res.status(400).json({ success: false, message: 'Invalid category for hourly booking' });
      }

      const hrs = Math.max(1, Number(requested_hours || 1));
      const fallbackRate = DEFAULT_HOURLY_RATES[cat];
      let hourlyRate = fallbackRate;

      const [svcRows] = await db.query(
        'SELECT * FROM services WHERE category = ? AND name = ? LIMIT 1',
        [cat, 'Other (Hourly)']
      );

      if (svcRows.length > 0) {
        selectedService = svcRows[0];
        hourlyRate = Number(selectedService.base_price || fallbackRate);
      } else {
        const [insertSvc] = await db.query(
          'INSERT INTO services (category, name, description, base_price, icon) VALUES (?,?,?,?,?)',
          [cat, 'Other (Hourly)', 'Hourly technician booking for unlisted issues', hourlyRate, cat === 'plumbing' ? '🔧' : '⚡']
        );
        const [created] = await db.query('SELECT * FROM services WHERE id = ?', [insertSvc.insertId]);
        selectedService = created[0];
      }

      resolvedServiceId = selectedService.id;
      serviceFee = parseFloat((hourlyRate * hrs).toFixed(2));
      finalIssue = (custom_issue || issue_description || `Other ${cat} issue`).toString().trim();
    } else {
      const [svc] = await db.query('SELECT * FROM services WHERE id = ?', [service_id]);
      if (svc.length === 0)
        return res.status(404).json({ success: false, message: 'Service not found' });
      selectedService = svc[0];
      resolvedServiceId = selectedService.id;
      serviceFee = parseFloat(selectedService.base_price || 0);
    }

    // Only assign verified technicians
    let assignedTech = technician_id || null;
    if (assignedTech) {
      const [tv] = await db.query(
        "SELECT id FROM technicians WHERE id = ? AND verification_status = 'verified'",
        [assignedTech]
      );
      if (tv.length === 0) assignedTech = null;
    }

    const gst = parseFloat((serviceFee * 0.18).toFixed(2));
    const total = parseFloat((serviceFee + gst).toFixed(2));
    const ref = genRef();

    const [result] = await db.query(`
      INSERT INTO bookings
        (booking_ref, user_id, technician_id, service_id, issue_description,
         scheduled_date, scheduled_time, address, latitude, longitude,
         payment_method, inspection_fee, total_amount)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [ref, req.user.id, assignedTech, resolvedServiceId, finalIssue,
       scheduled_date, scheduled_time, address, latitude || null, longitude || null,
       payment_method || 'cash', serviceFee, total]
    );

    // Send confirmation email
    const [user] = await db.query('SELECT email FROM users WHERE id = ?', [req.user.id]);
    if (user.length > 0) {
      await sendEmail(user[0].email,
        templates.bookingConfirmed(req.user.name, ref, selectedService.name, scheduled_date, scheduled_time)
      );
    }

    // DB notification
    await db.query(
      'INSERT INTO notifications (user_id, title, message, type) VALUES (?,?,?,?)',
      [req.user.id, 'Booking Confirmed', `Your booking ${ref} for ${selectedService.name} has been confirmed.`, 'booking']
    );

    res.status(201).json({
      success: true,
      message: 'Booking created successfully',
      booking: { id: result.insertId, booking_ref: ref, total_amount: total }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// GET /api/bookings/my
router.get('/my', authMiddleware, async (req, res) => {
  try {
    let query, params;
    if (req.user.role === 'user') {
      query = `
        SELECT b.*, s.name as service_name, s.category, s.icon,
               u2.name as technician_name, u2.phone as technician_phone,
               t.verification_status,
               EXISTS(
                 SELECT 1 FROM reviews r
                 WHERE r.booking_id = b.id AND r.user_id = ?
               ) as reviewed
        FROM bookings b
        JOIN services s ON b.service_id = s.id
        LEFT JOIN technicians t ON b.technician_id = t.id
        LEFT JOIN users u2 ON t.user_id = u2.id
        WHERE b.user_id = ? ORDER BY b.created_at DESC`;
      params = [req.user.id, req.user.id];
    } else if (req.user.role === 'technician') {
      query = `
        SELECT b.*, s.name as service_name, s.category, s.icon,
               u.name as customer_name, u.phone as customer_phone
        FROM bookings b
        JOIN services s ON b.service_id = s.id
        JOIN users u ON b.user_id = u.id
        WHERE b.technician_id = (SELECT id FROM technicians WHERE user_id = ?)
        ORDER BY b.created_at DESC`;
      params = [req.user.id];
    } else {
      query = `SELECT b.*, s.name as service_name, u.name as customer_name
               FROM bookings b JOIN services s ON b.service_id=s.id
               JOIN users u ON b.user_id=u.id ORDER BY b.created_at DESC LIMIT 100`;
      params = [];
    }
    const [rows] = await db.query(query, params);
    res.json({ success: true, bookings: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// GET /api/bookings/:id
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT b.*, s.name as service_name, s.category, s.base_price,
             u.name as customer_name, u.phone as customer_phone,
             u2.name as technician_name, u2.phone as technician_phone
      FROM bookings b
      JOIN services s ON b.service_id=s.id
      JOIN users u ON b.user_id=u.id
      LEFT JOIN technicians t ON b.technician_id=t.id
      LEFT JOIN users u2 ON t.user_id=u2.id
      WHERE b.id=?`, [req.params.id]);
    if (rows.length === 0)
      return res.status(404).json({ success: false, message: 'Booking not found' });
    res.json({ success: true, booking: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// PATCH /api/bookings/:id/status
router.patch('/:id/status', authMiddleware, async (req, res) => {
  const { status } = req.body;
  const allowed = ['pending', 'confirmed', 'in_progress', 'completed', 'cancelled'];
  if (!allowed.includes(status))
    return res.status(400).json({ success: false, message: 'Invalid status' });

  if (req.user.role === 'technician' && status === 'completed') {
    return res.status(403).json({
      success: false,
      message: 'Completion OTP verification is required to complete this booking'
    });
  }

  try {
    await db.query('UPDATE bookings SET status=? WHERE id=?', [status, req.params.id]);

    if (status === 'completed') {
      await completeBookingSideEffects(req.params.id);
    }

    res.json({ success: true, message: 'Status updated' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// POST /api/bookings/:id/completion-otp/request
router.post('/:id/completion-otp/request', authMiddleware, requireRole('technician'), async (req, res) => {
  try {
    const techId = await getTechnicianIdByUser(req.user.id);
    if (!techId) {
      return res.status(403).json({ success: false, message: 'Technician profile not found' });
    }

    const [rows] = await db.query(`
      SELECT b.id, b.booking_ref, b.status, b.technician_id, u.email, u.name
      FROM bookings b
      JOIN users u ON b.user_id = u.id
      WHERE b.id = ? LIMIT 1`, [req.params.id]);

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    const booking = rows[0];
    if (Number(booking.technician_id) !== Number(techId)) {
      return res.status(403).json({ success: false, message: 'You can only request OTP for your assigned bookings' });
    }
    if (booking.status !== 'in_progress') {
      return res.status(400).json({ success: false, message: 'OTP can only be requested for in-progress bookings' });
    }

    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const otpHash = hashOtp(otp);

    await db.query(
      'UPDATE booking_completion_otps SET consumed_at = NOW() WHERE booking_id = ? AND consumed_at IS NULL',
      [booking.id]
    );

    await db.query(
      `INSERT INTO booking_completion_otps
        (booking_id, otp_hash, expires_at, attempts)
       VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE), 0)`,
      [booking.id, otpHash, OTP_EXPIRY_MINUTES]
    );

    const emailResult = await sendEmail(booking.email,
      templates.bookingCompletionOtp(booking.name, booking.booking_ref, otp, OTP_EXPIRY_MINUTES)
    );

    if (!emailResult?.ok) {
      return res.status(503).json({
        success: false,
        message: 'OTP could not be emailed right now. Please try again later.'
      });
    }

    res.json({ success: true, message: 'Completion OTP sent to customer email' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// POST /api/bookings/:id/completion-otp/verify
router.post('/:id/completion-otp/verify', authMiddleware, requireRole('technician'), async (req, res) => {
  const { otp } = req.body;
  if (!otp || String(otp).trim().length < 4) {
    return res.status(400).json({ success: false, message: 'Valid OTP is required' });
  }

  try {
    const techId = await getTechnicianIdByUser(req.user.id);
    if (!techId) {
      return res.status(403).json({ success: false, message: 'Technician profile not found' });
    }

    const [bookingRows] = await db.query(
      'SELECT id, status, technician_id FROM bookings WHERE id = ? LIMIT 1',
      [req.params.id]
    );
    if (bookingRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    const booking = bookingRows[0];
    if (Number(booking.technician_id) !== Number(techId)) {
      return res.status(403).json({ success: false, message: 'You can only verify OTP for your assigned bookings' });
    }
    if (booking.status !== 'in_progress') {
      return res.status(400).json({ success: false, message: 'Only in-progress bookings can be completed' });
    }

    const [otpRows] = await db.query(
      `SELECT id, otp_hash, attempts, expires_at
       FROM booking_completion_otps
       WHERE booking_id = ? AND consumed_at IS NULL
       ORDER BY id DESC
       LIMIT 1`,
      [booking.id]
    );

    if (otpRows.length === 0) {
      return res.status(400).json({ success: false, message: 'No active OTP found. Please request a new OTP.' });
    }

    const otpRecord = otpRows[0];
    const now = new Date();
    const expiresAt = new Date(otpRecord.expires_at);
    if (now > expiresAt) {
      return res.status(400).json({ success: false, message: 'OTP expired. Please request a new OTP.' });
    }
    if (Number(otpRecord.attempts) >= OTP_MAX_ATTEMPTS) {
      return res.status(429).json({ success: false, message: 'Maximum OTP attempts exceeded. Request a new OTP.' });
    }

    const matched = hashOtp(String(otp).trim()) === otpRecord.otp_hash;
    if (!matched) {
      await db.query('UPDATE booking_completion_otps SET attempts = attempts + 1 WHERE id = ?', [otpRecord.id]);
      return res.status(400).json({ success: false, message: 'Invalid OTP' });
    }

    await db.query('UPDATE booking_completion_otps SET consumed_at = NOW() WHERE id = ?', [otpRecord.id]);
    await db.query('UPDATE bookings SET status = ? WHERE id = ?', ['completed', booking.id]);
    await completeBookingSideEffects(booking.id);

    res.json({ success: true, message: 'OTP verified. Booking marked as completed.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// POST /api/bookings/:id/review
router.post('/:id/review', authMiddleware, requireRole('user'), async (req, res) => {
  const { rating, comment } = req.body;
  if (!rating || rating < 1 || rating > 5)
    return res.status(400).json({ success: false, message: 'Rating must be 1-5' });
  try {
    const [rows] = await db.query(
      'SELECT * FROM bookings WHERE id=? AND user_id=? AND status="completed"',
      [req.params.id, req.user.id]
    );
    if (rows.length === 0)
      return res.status(403).json({ success: false, message: 'Can only review completed bookings' });
    const booking = rows[0];

    const [existing] = await db.query(
      'SELECT id FROM reviews WHERE booking_id = ? AND user_id = ? LIMIT 1',
      [booking.id, req.user.id]
    );
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: 'You already reviewed this booking' });
    }

    await db.query(
      'INSERT INTO reviews (booking_id, user_id, technician_id, rating, comment) VALUES (?,?,?,?,?)',
      [booking.id, req.user.id, booking.technician_id, rating, comment || '']
    );
    await db.query(`
      UPDATE technicians SET
        rating=(SELECT AVG(rating) FROM reviews WHERE technician_id=?),
        total_jobs=(SELECT COUNT(*) FROM bookings WHERE technician_id=? AND status='completed')
      WHERE id=?`,
      [booking.technician_id, booking.technician_id, booking.technician_id]
    );
    res.json({ success: true, message: 'Review submitted' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
