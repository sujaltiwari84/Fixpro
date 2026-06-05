import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../utils/api';

export default function PaymentPage() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/bookings/${bookingId}`)
      .then(r => { setBooking(r.data.booking); setLoading(false); })
      .catch(() => setLoading(false));
  }, [bookingId]);

  const loadRazorpay = () => new Promise(resolve => {
    if (window.Razorpay) return resolve(true);
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });

  const handlePayment = async () => {
    setError('');
    setPaying(true);
    try {
      const loaded = await loadRazorpay();
      if (!loaded) { setError('Could not load payment gateway. Check your internet.'); setPaying(false); return; }

      const { data } = await api.post('/payments/create-order', { booking_id: bookingId });

      const options = {
        key: data.key_id,
        amount: data.amount,
        currency: data.currency,
        name: 'FixPro',
        description: `Booking ${data.booking_ref}`,
        order_id: data.order_id,
        prefill: { name: data.user_name, email: data.user_email },
        theme: { color: '#f5a623' },
        handler: async (response) => {
          try {
            await api.post('/payments/verify', {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              booking_id: bookingId
            });
            navigate('/dashboard?payment=success');
          } catch {
            setError('Payment verification failed. Contact support.');
          }
        },
        modal: { ondismiss: () => setPaying(false) }
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', () => {
        setError('Payment failed. Please try again.');
        setPaying(false);
      });
      rzp.open();
    } catch (e) {
      setError(e.response?.data?.message || 'Payment failed. Try again.');
      setPaying(false);
    }
  };

  if (loading) return (
    <div style={{ textAlign: 'center', padding: '4rem' }}><span className="spinner" /></div>
  );

  if (!booking) return (
    <div style={{ textAlign: 'center', padding: '4rem', color: '#666' }}>Booking not found.</div>
  );

  if (booking.payment_status === 'paid') return (
    <div style={{ textAlign: 'center', padding: '4rem' }}>
      <div style={{ fontSize: 52, marginBottom: 16 }}>✅</div>
      <h2 style={{ fontFamily: 'Syne,sans-serif', color: '#fff', marginBottom: 8 }}>Already Paid</h2>
      <p style={{ color: '#666' }}>This booking has been paid successfully.</p>
      <button className="btn-primary" style={{ maxWidth: 200, margin: '20px auto 0', display: 'block' }}
        onClick={() => navigate('/dashboard')}>Go to Dashboard</button>
    </div>
  );

  return (
    <div className="page" style={{ maxWidth: 480 }}>
      <h1 style={{ fontFamily: 'Syne,sans-serif', fontSize: '1.8rem', color: '#fff', marginBottom: 4 }}>Complete Payment</h1>
      <p style={{ color: '#666', fontSize: 14, marginBottom: 24 }}>Secure payment powered by Razorpay</p>

      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #1e2330', fontSize: 13 }}>
          <span style={{ color: '#666' }}>Booking Ref</span>
          <span style={{ color: '#f5a623', fontWeight: 600 }}>{booking.booking_ref}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #1e2330', fontSize: 13 }}>
          <span style={{ color: '#666' }}>Service</span>
          <span style={{ color: '#ccc' }}>{booking.service_name}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #1e2330', fontSize: 13 }}>
          <span style={{ color: '#666' }}>Date & Time</span>
          <span style={{ color: '#ccc' }}>{booking.scheduled_date} at {booking.scheduled_time}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #1e2330', fontSize: 13 }}>
          <span style={{ color: '#666' }}>Technician</span>
          <span style={{ color: '#ccc' }}>{booking.technician_name || 'Technician will be assigning soon'}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 0', fontSize: 16, fontWeight: 600 }}>
          <span>Total Amount</span>
          <span style={{ color: '#f5a623' }}>₹{booking.total_amount}</span>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20, background: '#1a2a1a', borderColor: '#2a3a2a' }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <div style={{ fontSize: 20 }}>🔒</div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, color: '#4caf50' }}>100% Secure Payment</div>
            <div style={{ fontSize: 12, color: '#555', marginTop: 4 }}>
              Powered by Razorpay. Supports UPI, Credit/Debit Card, Net Banking, and Wallets.
            </div>
          </div>
        </div>
      </div>

      {error && <p className="error" style={{ marginBottom: 16 }}>{error}</p>}

      <button className="btn-primary" disabled={paying} onClick={handlePayment}>
        {paying ? <span className="spinner" /> : `Pay ₹${booking.total_amount} →`}
      </button>

      <button className="btn-outline" style={{ width: '100%', marginTop: 10 }}
        onClick={() => navigate('/dashboard')}>Pay Later (Cash on Service)</button>

      <p style={{ fontSize: 12, color: '#444', textAlign: 'center', marginTop: 16 }}>
        By paying, you agree to FixPro's terms of service.
      </p>
    </div>
  );
}
