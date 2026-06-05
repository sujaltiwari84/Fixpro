import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';

const STATUS_COLORS = {
  pending: 'badge-warning', confirmed: 'badge-info',
  in_progress: 'badge-info', completed: 'badge-success', cancelled: 'badge-danger'
};

export default function UserDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('all');

  useEffect(() => {
    if (!user) { navigate('/login'); return; }
    api.get('/bookings/my').then(r => { setBookings(r.data.bookings); setLoading(false); })
      .catch(() => setLoading(false));
  }, [user, navigate]);

  const filtered = tab === 'all' ? bookings : bookings.filter(b => b.status === tab);

  const cancel = async (id) => {
    if (!window.confirm('Cancel this booking?')) return;
    await api.patch(`/bookings/${id}/status`, { status: 'cancelled' });
    setBookings(bs => bs.map(b => b.id === id ? { ...b, status: 'cancelled' } : b));
  };

  const s = {
    header: { background: '#131720', border: '1px solid #1e2330', borderRadius: 16, padding: '1.5rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: 16 },
    avatar: { width: 52, height: 52, borderRadius: '50%', background: '#1a2a3a', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, fontWeight: 700, color: '#5ba8e0', flexShrink: 0 },
    tabBar: { display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap' },
    bookingCard: { background: '#131720', border: '1px solid #1e2330', borderRadius: 14, padding: '1.25rem', marginBottom: 12 },
  };

  const tabBtn = (val, label) => (
    <button onClick={() => setTab(val)} style={{
      padding: '8px 16px', borderRadius: 8, fontSize: 13, border: '1px solid',
      background: tab === val ? '#221f14' : 'transparent',
      color: tab === val ? '#f5a623' : '#666',
      borderColor: tab === val ? '#f5a623' : '#2a2e3d',
    }}>{label}</button>
  );

  return (
    <div className="page">
      {/* Profile header */}
      <div style={s.header}>
        <div style={s.avatar}>{user?.name?.charAt(0)}</div>
        <div style={{ flex: 1 }}>
          <h2 style={{ fontFamily: 'Syne,sans-serif', fontSize: '1.3rem', color: '#fff' }}>{user?.name}</h2>
          <p style={{ fontSize: 13, color: '#666', marginTop: 2 }}>{user?.email}</p>
        </div>
        <button onClick={() => navigate('/book')} style={{
          background: '#f5a623', color: '#0d0f14', fontWeight: 600, fontSize: 13,
          padding: '10px 20px', borderRadius: 10, border: 'none'
        }}>+ Book Service</button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 24 }}>
        {[
          { label: 'Total Bookings', val: bookings.length },
          { label: 'Completed', val: bookings.filter(b => b.status === 'completed').length },
          { label: 'Pending', val: bookings.filter(b => b.status === 'pending').length },
        ].map(({ label, val }) => (
          <div key={label} style={{ background: '#1a1e2b', borderRadius: 12, padding: '1rem', textAlign: 'center' }}>
            <div style={{ fontSize: 26, fontWeight: 700, color: '#f5a623', fontFamily: 'Syne,sans-serif' }}>{val}</div>
            <div style={{ fontSize: 12, color: '#666', marginTop: 4 }}>{label}</div>
          </div>
        ))}
      </div>

      <h3 style={{ fontFamily: 'Syne,sans-serif', color: '#fff', marginBottom: 16 }}>My Bookings</h3>

      {/* Tab filter */}
      <div style={s.tabBar}>
        {tabBtn('all', 'All')}
        {tabBtn('pending', 'Pending')}
        {tabBtn('confirmed', 'Confirmed')}
        {tabBtn('completed', 'Completed')}
        {tabBtn('cancelled', 'Cancelled')}
      </div>

      {loading && <div style={{ textAlign: 'center', padding: '3rem' }}><span className="spinner" /></div>}

      {!loading && filtered.length === 0 && (
        <div style={{ textAlign: 'center', padding: '3rem', color: '#555' }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>📋</div>
          <p>No bookings found.</p>
          <button className="btn-primary" style={{ maxWidth: 200, margin: '16px auto 0', display: 'block' }}
            onClick={() => navigate('/book')}>Book a Service</button>
        </div>
      )}

      {filtered.map(b => (
        <div key={b.id} style={s.bookingCard}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 20 }}>{b.icon || (b.category === 'plumbing' ? '🔧' : '⚡')}</span>
                <span style={{ fontWeight: 600, fontSize: 15 }}>{b.service_name}</span>
              </div>
              <div style={{ fontSize: 12, color: '#555', marginTop: 4 }}>Ref: {b.booking_ref}</div>
            </div>
            <span className={`badge ${STATUS_COLORS[b.status] || 'badge-info'}`} style={{ textTransform: 'capitalize' }}>{b.status}</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 13 }}>
            <div><span style={{ color: '#666' }}>Date: </span><span style={{ color: '#ccc' }}>{b.scheduled_date}</span></div>
            <div><span style={{ color: '#666' }}>Time: </span><span style={{ color: '#ccc' }}>{b.scheduled_time}</span></div>
            <div><span style={{ color: '#666' }}>Technician: </span><span style={{ color: '#ccc' }}>{b.technician_name || 'Assigning...'}</span></div>
            <div><span style={{ color: '#666' }}>Amount: </span><span style={{ color: '#f5a623' }}>₹{b.total_amount}</span></div>
          </div>

          <div style={{ fontSize: 12, color: '#555', marginTop: 8, borderTop: '1px solid #1e2330', paddingTop: 8 }}>
            📍 {b.address?.slice(0, 60)}{b.address?.length > 60 ? '...' : ''}
          </div>

          {b.status === 'pending' && (
            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
              {b.payment_status !== 'paid' && (
                <button onClick={() => navigate(`/pay/${b.id}`)} style={{
                  background: '#f5a623', border: '1px solid #f5a623',
                  color: '#0d0f14', fontSize: 12, padding: '6px 14px', borderRadius: 8, fontWeight: 600
                }}>Pay Now</button>
              )}
              <button onClick={() => cancel(b.id)} style={{
                background: 'transparent', border: '1px solid #2a1a1a',
                color: '#ef5350', fontSize: 12, padding: '6px 14px', borderRadius: 8
              }}>Cancel Booking</button>
            </div>
          )}

          {b.status !== 'cancelled' && b.status !== 'pending' && b.payment_status !== 'paid' && (
            <button onClick={() => navigate(`/pay/${b.id}`)} style={{
              marginTop: 10, background: '#f5a623', border: '1px solid #f5a623',
              color: '#0d0f14', fontSize: 12, padding: '6px 14px', borderRadius: 8, fontWeight: 600
            }}>Pay Now</button>
          )}

          {b.status === 'completed' && (
            b.reviewed ? (
              <div style={{ marginTop: 10 }}>
                <span className="badge badge-success">Reviewed</span>
              </div>
            ) : (
              <button onClick={() => navigate(`/review/${b.id}`)} style={{
                marginTop: 10, background: '#1a1e2b', border: '1px solid #f5a623',
                color: '#f5a623', fontSize: 12, padding: '6px 14px', borderRadius: 8, fontWeight: 600
              }}>Rate Technician</button>
            )
          )}
        </div>
      ))}
    </div>
  );
}
