import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';

const STATUS_COLORS = {
  pending: 'badge-warning', confirmed: 'badge-info',
  in_progress: 'badge-info', completed: 'badge-success', cancelled: 'badge-danger'
};

const NEXT_STATUS = {
  pending: 'confirmed', confirmed: 'in_progress'
};

export default function TechDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [bookings, setBookings] = useState([]);
  const [available, setAvailable] = useState(true);
  const [loading, setLoading] = useState(true);
  const [locLoading, setLocLoading] = useState(false);
  const [tab, setTab] = useState('all');
  const [otpState, setOtpState] = useState({});

  useEffect(() => {
    if (!user || user.role !== 'technician') { navigate('/login'); return; }
    api.get('/bookings/my').then(r => { setBookings(r.data.bookings); setLoading(false); })
      .catch(() => setLoading(false));
  }, [user, navigate]);

  const toggleAvailability = async () => {
    const next = !available;
    setAvailable(next);
    await api.put('/technicians/availability', { is_available: next });
  };

  const updateLocation = () => {
    if (!navigator.geolocation) return alert('Geolocation not supported');
    setLocLoading(true);
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const { latitude, longitude } = pos.coords;
      try {
        const r = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`);
        const d = await r.json();
        await api.put('/technicians/location', { latitude, longitude, address: d.display_name });
        alert('✅ Location updated successfully!');
      } catch {
        await api.put('/technicians/location', { latitude, longitude, address: '' });
        alert('✅ Location updated!');
      }
      setLocLoading(false);
    }, () => { alert('Location access denied'); setLocLoading(false); });
  };

  const advanceStatus = async (id, currentStatus) => {
    const next = NEXT_STATUS[currentStatus];
    if (!next) return;
    await api.patch(`/bookings/${id}/status`, { status: next });
    setBookings(bs => bs.map(b => b.id === id ? { ...b, status: next } : b));
  };

  const updateOtpState = (bookingId, patch) => {
    setOtpState(prev => ({
      ...prev,
      [bookingId]: { ...(prev[bookingId] || {}), ...patch }
    }));
  };

  const requestCompletionOtp = async (bookingId) => {
    updateOtpState(bookingId, { requesting: true, error: '', success: '' });
    try {
      const r = await api.post(`/bookings/${bookingId}/completion-otp/request`);
      updateOtpState(bookingId, {
        requesting: false,
        requested: true,
        success: r.data?.message || 'OTP sent to customer email'
      });
    } catch (e) {
      updateOtpState(bookingId, {
        requesting: false,
        error: e.response?.data?.message || 'Failed to send OTP'
      });
    }
  };

  const verifyCompletionOtp = async (bookingId) => {
    const state = otpState[bookingId] || {};
    const value = String(state.otp || '').trim();
    if (value.length < 4) {
      updateOtpState(bookingId, { error: 'Enter the OTP shared by customer' });
      return;
    }

    updateOtpState(bookingId, { verifying: true, error: '', success: '' });
    try {
      const r = await api.post(`/bookings/${bookingId}/completion-otp/verify`, { otp: value });
      setBookings(bs => bs.map(b => b.id === bookingId ? { ...b, status: 'completed' } : b));
      updateOtpState(bookingId, {
        verifying: false,
        requested: false,
        otp: '',
        success: r.data?.message || 'Booking completed'
      });
    } catch (e) {
      updateOtpState(bookingId, {
        verifying: false,
        error: e.response?.data?.message || 'OTP verification failed'
      });
    }
  };

  const filtered = tab === 'all' ? bookings : bookings.filter(b => b.status === tab);
  const earnings = bookings.filter(b => b.status === 'completed').reduce((sum, b) => sum + parseFloat(b.total_amount || 0), 0);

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
      {/* Header */}
      <div style={{ background: '#131720', border: '1px solid #1e2330', borderRadius: 16, padding: '1.5rem', marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16 }}>
          <div style={{ width: 52, height: 52, borderRadius: '50%', background: '#2a1a2a', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, fontWeight: 700, color: '#c580e0' }}>
            {user?.name?.charAt(0)}
          </div>
          <div style={{ flex: 1 }}>
            <h2 style={{ fontFamily: 'Syne,sans-serif', fontSize: '1.3rem', color: '#fff' }}>{user?.name}</h2>
            <p style={{ fontSize: 13, color: '#666', marginTop: 2 }}>Technician Account</p>
          </div>
          {/* Availability toggle */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 13, color: '#888' }}>Available</span>
            <div onClick={toggleAvailability} style={{
              width: 44, height: 24, borderRadius: 12, background: available ? '#1a2a1a' : '#2a1a1a',
              border: `1px solid ${available ? '#4caf50' : '#ef5350'}`,
              position: 'relative', cursor: 'pointer', transition: 'all .3s'
            }}>
              <div style={{
                width: 18, height: 18, borderRadius: '50%', position: 'absolute', top: 2,
                left: available ? 22 : 2, transition: 'left .3s',
                background: available ? '#4caf50' : '#ef5350'
              }} />
            </div>
          </div>
        </div>
        <button onClick={updateLocation} style={{
          width: '100%', padding: 12, background: '#1a1e2b', border: '1px dashed #2a2e3d',
          borderRadius: 10, color: locLoading ? '#888' : '#5ba8e0', fontSize: 13
        }}>
          {locLoading ? '📍 Updating location...' : '📍 Update my current location'}
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginBottom: 24 }}>
        {[
          { label: 'Total Jobs', val: bookings.length },
          { label: 'Completed', val: bookings.filter(b => b.status === 'completed').length },
          { label: 'Pending', val: bookings.filter(b => b.status === 'pending').length },
          { label: 'Earnings', val: `₹${earnings.toFixed(0)}` },
        ].map(({ label, val }) => (
          <div key={label} style={{ background: '#1a1e2b', borderRadius: 12, padding: '1rem', textAlign: 'center' }}>
            <div style={{ fontSize: 22, fontWeight: 700, color: '#f5a623', fontFamily: 'Syne,sans-serif' }}>{val}</div>
            <div style={{ fontSize: 11, color: '#666', marginTop: 4 }}>{label}</div>
          </div>
        ))}
      </div>

      <h3 style={{ fontFamily: 'Syne,sans-serif', color: '#fff', marginBottom: 16 }}>Assigned Jobs</h3>

      <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap' }}>
        {tabBtn('all', 'All')}
        {tabBtn('pending', 'Pending')}
        {tabBtn('confirmed', 'Confirmed')}
        {tabBtn('in_progress', 'In Progress')}
        {tabBtn('completed', 'Completed')}
      </div>

      {loading && <div style={{ textAlign: 'center', padding: '3rem' }}><span className="spinner" /></div>}

      {!loading && filtered.length === 0 && (
        <div style={{ textAlign: 'center', padding: '3rem', color: '#555' }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>🔧</div>
          <p>No jobs assigned yet.</p>
        </div>
      )}

      {filtered.map(b => (
        <div key={b.id} style={{ background: '#131720', border: '1px solid #1e2330', borderRadius: 14, padding: '1.25rem', marginBottom: 12 }}>
          {(() => {
            const state = otpState[b.id] || {};
            return (
              <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 18 }}>{b.category === 'plumbing' ? '🔧' : '⚡'}</span>
                <span style={{ fontWeight: 600, fontSize: 15 }}>{b.service_name}</span>
              </div>
              <div style={{ fontSize: 12, color: '#555', marginTop: 3 }}>Ref: {b.booking_ref}</div>
            </div>
            <span className={`badge ${STATUS_COLORS[b.status] || 'badge-info'}`} style={{ textTransform: 'capitalize' }}>{b.status?.replace('_', ' ')}</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 13, marginBottom: 10 }}>
            <div><span style={{ color: '#666' }}>Customer: </span><span style={{ color: '#ccc' }}>{b.customer_name}</span></div>
            <div><span style={{ color: '#666' }}>Phone: </span><span style={{ color: '#ccc' }}>{b.customer_phone}</span></div>
            <div><span style={{ color: '#666' }}>Date: </span><span style={{ color: '#ccc' }}>{b.scheduled_date}</span></div>
            <div><span style={{ color: '#666' }}>Time: </span><span style={{ color: '#ccc' }}>{b.scheduled_time}</span></div>
          </div>

          <div style={{ fontSize: 12, color: '#555', borderTop: '1px solid #1e2330', paddingTop: 8, marginBottom: 10 }}>
            📍 {b.address?.slice(0, 70)}{b.address?.length > 70 ? '...' : ''}
          </div>

          {NEXT_STATUS[b.status] && (
            <button onClick={() => advanceStatus(b.id, b.status)} style={{
              background: '#1a2a1a', border: '1px solid #4caf50', color: '#4caf50',
              fontSize: 13, padding: '8px 16px', borderRadius: 8
            }}>
              Mark as {NEXT_STATUS[b.status].replace('_', ' ')} →
            </button>
          )}

          {b.status === 'in_progress' && (
            <div style={{ marginTop: 12, borderTop: '1px solid #1e2330', paddingTop: 12 }}>
              <div style={{ fontSize: 12, color: '#f5a623', marginBottom: 8 }}>
                Ask customer for OTP from their email before completion.
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  onClick={() => requestCompletionOtp(b.id)}
                  disabled={state.requesting}
                  style={{
                    background: '#1a1e2b', border: '1px solid #2a2e3d', color: '#5ba8e0',
                    fontSize: 13, padding: '8px 14px', borderRadius: 8
                  }}
                >
                  {state.requesting ? 'Sending OTP...' : 'Send OTP to Customer Email'}
                </button>

                <input
                  value={state.otp || ''}
                  onChange={(e) => updateOtpState(b.id, { otp: e.target.value.replace(/\D/g, '').slice(0, 6) })}
                  placeholder="Enter 6-digit OTP"
                  style={{ width: 170 }}
                />

                <button
                  onClick={() => verifyCompletionOtp(b.id)}
                  disabled={state.verifying}
                  style={{
                    background: '#1a2a1a', border: '1px solid #4caf50', color: '#4caf50',
                    fontSize: 13, padding: '8px 14px', borderRadius: 8
                  }}
                >
                  {state.verifying ? 'Verifying...' : 'Verify OTP & Complete'}
                </button>
              </div>
              {state.error && <div style={{ color: '#ef5350', fontSize: 12, marginTop: 8 }}>{state.error}</div>}
              {state.success && <div style={{ color: '#4caf50', fontSize: 12, marginTop: 8 }}>{state.success}</div>}
            </div>
          )}
              </>
            );
          })()}
        </div>
      ))}
    </div>
  );
}
