import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../utils/api';

export default function ReviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [booking, setBooking] = useState(null);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    api.get(`/bookings/${id}`).then(r => setBooking(r.data.booking)).catch(() => navigate('/dashboard'));
  }, [id, navigate]);

  const submit = async () => {
    if (!rating) return alert('Please select a star rating');
    setSubmitting(true);
    try {
      await api.post(`/bookings/${id}/review`, { rating, comment });
      setDone(true);
    } catch (e) {
      alert(e.response?.data?.message || 'Could not submit review');
    }
    setSubmitting(false);
  };

  if (done) return (
    <div style={{ textAlign: 'center', padding: '5rem 2rem' }}>
      <div style={{ fontSize: 52, marginBottom: 16 }}>🌟</div>
      <h2 style={{ fontFamily: 'Syne,sans-serif', fontSize: '1.8rem', color: '#fff', marginBottom: 8 }}>Thanks for your review!</h2>
      <p style={{ color: '#666', marginBottom: 24 }}>Your feedback helps other customers choose the best technician.</p>
      <button className="btn-primary" style={{ maxWidth: 200, margin: '0 auto', display: 'block' }} onClick={() => navigate('/dashboard')}>Back to Dashboard</button>
    </div>
  );

  return (
    <div className="page" style={{ maxWidth: 480 }}>
      <h1 style={{ fontFamily: 'Syne,sans-serif', fontSize: '1.8rem', color: '#fff', marginBottom: 4 }}>Leave a Review</h1>
      <p style={{ color: '#666', fontSize: 14, marginBottom: 24 }}>How was your experience?</p>

      {booking && (
        <div className="card" style={{ marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 28 }}>{booking.category === 'plumbing' ? '🔧' : '⚡'}</span>
            <div>
              <div style={{ fontWeight: 600, color: '#e0e0e0' }}>{booking.service_name}</div>
              <div style={{ fontSize: 12, color: '#555' }}>Technician: {booking.technician_name || 'N/A'}</div>
            </div>
          </div>
        </div>
      )}

      <div className="card">
        <label className="label">Your Rating</label>
        <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
          {[1, 2, 3, 4, 5].map(n => (
            <span key={n} onClick={() => setRating(n)} onMouseEnter={() => setHover(n)} onMouseLeave={() => setHover(0)}
              style={{ fontSize: 36, cursor: 'pointer', transition: 'transform .1s', transform: hover >= n || rating >= n ? 'scale(1.15)' : 'scale(1)',
                filter: hover >= n || rating >= n ? 'none' : 'grayscale(1) opacity(0.3)' }}>
              ⭐
            </span>
          ))}
        </div>
        <label className="label">Comment (optional)</label>
        <textarea rows={4} placeholder="Tell us about your experience with the technician..."
          value={comment} onChange={e => setComment(e.target.value)}
          style={{ resize: 'vertical', marginBottom: 20 }} />
        <div style={{ display: 'flex', gap: 12 }}>
          <button className="btn-outline" onClick={() => navigate('/dashboard')}>Skip</button>
          <button className="btn-primary" disabled={submitting || !rating} onClick={submit}>
            {submitting ? <span className="spinner" /> : 'Submit Review'}
          </button>
        </div>
      </div>
    </div>
  );
}
