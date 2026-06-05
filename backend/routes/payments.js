const express = require('express');
const router = express.Router();
const Razorpay = require('razorpay');
const crypto = require('crypto');
const db = require('../config/db');
const { authMiddleware, requireRole } = require('../middleware/auth');
const { sendEmail, templates } = require('../config/mailer');

function getRazorpayClient() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    throw new Error('Razorpay keys missing in backend .env');
  }

  return new Razorpay({ key_id: keyId, key_secret: keySecret });
}

// POST /api/payments/create-order
// Creates a Razorpay order for a booking
router.post('/create-order', authMiddleware, requireRole('user'), async (req, res) => {
  const { booking_id } = req.body;
  try {
    const razorpay = getRazorpayClient();
    const [rows] = await db.query(
      'SELECT * FROM bookings WHERE id = ? AND user_id = ?',
      [booking_id, req.user.id]
    );
    if (rows.length === 0)
      return res.status(404).json({ success: false, message: 'Booking not found' });

    const booking = rows[0];
    if (booking.payment_status === 'paid')
      return res.status(400).json({ success: false, message: 'Already paid' });

    const amount = Math.round(parseFloat(booking.total_amount) * 100); // paise

    const order = await razorpay.orders.create({
      amount,
      currency: 'INR',
      receipt: booking.booking_ref,
      notes: { booking_id: booking.id, user_id: req.user.id }
    });

    await db.query('UPDATE bookings SET razorpay_order_id = ? WHERE id = ?',
      [order.id, booking.id]);

    res.json({
      success: true,
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      key_id: process.env.RAZORPAY_KEY_ID,
      booking_ref: booking.booking_ref,
      user_name: req.user.name,
      user_email: req.user.email,
    });
  } catch (err) {
    console.error(err);
    const providerMessage = err?.error?.description || err?.message;
    if (String(providerMessage || '').toLowerCase().includes('authentication failed')) {
      return res.status(500).json({
        success: false,
        message: 'Razorpay authentication failed. Update RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env and restart backend.'
      });
    }
    res.status(500).json({ success: false, message: providerMessage || 'Could not create payment order' });
  }
});

// POST /api/payments/verify
// Verifies Razorpay signature after payment
router.post('/verify', authMiddleware, requireRole('user'), async (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, booking_id } = req.body;
  try {
    if (!process.env.RAZORPAY_KEY_SECRET) {
      return res.status(500).json({ success: false, message: 'Razorpay key secret is missing in backend/.env' });
    }

    const sign = razorpay_order_id + '|' + razorpay_payment_id;
    const expected = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(sign)
      .digest('hex');

    if (expected !== razorpay_signature)
      return res.status(400).json({ success: false, message: 'Payment verification failed' });

    await db.query(
      'UPDATE bookings SET razorpay_payment_id = ?, payment_status = "paid", status = "confirmed" WHERE id = ?',
      [razorpay_payment_id, booking_id]
    );

    // Fetch booking + user for email
    const [rows] = await db.query(`
      SELECT b.*, u.email, u.name FROM bookings b
      JOIN users u ON b.user_id = u.id WHERE b.id = ?`, [booking_id]);

    if (rows.length > 0) {
      const b = rows[0];
      await sendEmail(b.email,
        templates.paymentConfirmed(b.name, b.booking_ref, b.total_amount, razorpay_payment_id)
      );
      // DB notification
      await db.query(
        'INSERT INTO notifications (user_id, title, message, type) VALUES (?,?,?,?)',
        [b.user_id, 'Payment Confirmed', `Payment of ₹${b.total_amount} received for booking ${b.booking_ref}`, 'payment']
      );
    }

    res.json({ success: true, message: 'Payment verified successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// POST /api/payments/refund
router.post('/refund', authMiddleware, async (req, res) => {
  const { booking_id } = req.body;
  try {
    const razorpay = getRazorpayClient();
    const [rows] = await db.query('SELECT * FROM bookings WHERE id = ?', [booking_id]);
    if (rows.length === 0)
      return res.status(404).json({ success: false, message: 'Booking not found' });

    const booking = rows[0];
    if (booking.payment_status !== 'paid')
      return res.status(400).json({ success: false, message: 'No payment to refund' });
    if (!booking.razorpay_payment_id)
      return res.status(400).json({ success: false, message: 'No payment ID found' });

    const refund = await razorpay.payments.refund(booking.razorpay_payment_id, {
      amount: Math.round(parseFloat(booking.total_amount) * 100),
      notes: { reason: 'Customer cancellation', booking_ref: booking.booking_ref }
    });

    await db.query(
      'UPDATE bookings SET payment_status = "refunded", refund_id = ?, status = "cancelled" WHERE id = ?',
      [refund.id, booking.id]
    );

    res.json({ success: true, message: 'Refund initiated', refund_id: refund.id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Refund failed' });
  }
});

// GET /api/payments/status/:booking_id
router.get('/status/:booking_id', authMiddleware, async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT payment_status, razorpay_payment_id, razorpay_order_id, total_amount FROM bookings WHERE id = ?',
      [req.params.booking_id]
    );
    if (rows.length === 0)
      return res.status(404).json({ success: false, message: 'Not found' });
    res.json({ success: true, ...rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
