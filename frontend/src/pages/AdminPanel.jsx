import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';

const STATUS_COLORS = {
  pending: 'badge-warning', confirmed: 'badge-info',
  in_progress: 'badge-info', completed: 'badge-success', cancelled: 'badge-danger'
};

const VERIFY_COLORS = {
  pending: 'badge-warning', verified: 'badge-success', rejected: 'badge-danger'
};

export default function AdminPanel() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState('overview');
  const [stats, setStats] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [techFilter, setTechFilter] = useState('pending');
  const [bookingFilter, setBookingFilter] = useState('');
  const [rejectModal, setRejectModal] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [assignModal, setAssignModal] = useState(null);
  const [availableTechs, setAvailableTechs] = useState([]);
  const [selectedTech, setSelectedTech] = useState('');
  const [hourlyRates, setHourlyRates] = useState({ plumbing: 299, electrical: 349 });
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);

  useEffect(() => {
    if (!user || user.role !== 'admin') { navigate('/'); return; }
    loadStats();
  }, [user, navigate]);

  useEffect(() => {
    if (tab === 'overview') loadStats();
    if (tab === 'bookings') loadBookings();
    if (tab === 'technicians') loadTechnicians();
    if (tab === 'users') loadUsers();
    if (tab === 'logs') loadLogs();
    if (tab === 'settings') loadSettings();
  }, [tab, techFilter, bookingFilter]);

  const loadStats = async () => {
    try { const r = await api.get('/admin/stats'); setStats(r.data.stats); } catch {}
  };
  const loadBookings = async () => {
    setLoading(true);
    try {
      const q = bookingFilter ? `?status=${bookingFilter}` : '';
      const r = await api.get(`/admin/bookings${q}`);
      setBookings(r.data.bookings);
    } catch {} finally { setLoading(false); }
  };
  const loadTechnicians = async () => {
    setLoading(true);
    try {
      const r = await api.get(`/admin/technicians?status=${techFilter}`);
      setTechnicians(r.data.technicians);
    } catch {} finally { setLoading(false); }
  };
  const loadUsers = async () => {
    setLoading(true);
    try { const r = await api.get('/admin/users'); setUsers(r.data.users); }
    catch {} finally { setLoading(false); }
  };
  const loadLogs = async () => {
    try { const r = await api.get('/admin/logs'); setLogs(r.data.logs); } catch {}
  };
  const loadSettings = async () => {
    setSettingsLoading(true);
    try {
      const r = await api.get('/admin/settings/hourly-rates');
      setHourlyRates({
        plumbing: Number(r.data?.rates?.plumbing || 299),
        electrical: Number(r.data?.rates?.electrical || 349),
      });
    } catch {} finally { setSettingsLoading(false); }
  };

  const saveSettings = async () => {
    setSettingsSaving(true);
    try {
      await api.put('/admin/settings/hourly-rates', {
        plumbing: Number(hourlyRates.plumbing),
        electrical: Number(hourlyRates.electrical)
      });
      alert('Hourly rates updated successfully');
      loadSettings();
    } catch (e) {
      alert(e.response?.data?.message || 'Could not update rates');
    } finally { setSettingsSaving(false); }
  };

  const verifyTech = async (id, action, reason) => {
    await api.patch(`/admin/technicians/${id}/verify`, { action, reason });
    setRejectModal(null); setRejectReason('');
    loadTechnicians(); loadStats();
  };

  const openAssign = async (booking) => {
    const r = await api.get('/admin/technicians?status=verified');
    setAvailableTechs(r.data.technicians);
    setAssignModal(booking);
    setSelectedTech('');
  };

  const assignTech = async () => {
    if (!selectedTech) return;
    await api.patch(`/admin/bookings/${assignModal.id}/assign`, { technician_id: selectedTech });
    setAssignModal(null);
    loadBookings();
  };

  const updateBookingStatus = async (id, status) => {
    await api.patch(`/admin/bookings/${id}/status`, { status });
    loadBookings();
  };

  const s = {
    page: { background: '#0d0f14', minHeight: '100vh', fontFamily: "'DM Sans',sans-serif" },
    sidebar: { width: 220, background: '#131720', borderRight: '1px solid #1e2330', minHeight: '100vh', padding: '1.5rem 0', position: 'fixed', top: 0, left: 0 },
    main: { marginLeft: 220, padding: '2rem' },
    navItem: (active) => ({ display: 'block', padding: '10px 24px', fontSize: 14, cursor: 'pointer', color: active ? '#f5a623' : '#888', background: active ? '#1a1e2b' : 'transparent', borderLeft: active ? '3px solid #f5a623' : '3px solid transparent', transition: 'all .2s' }),
    card: { background: '#131720', border: '1px solid #1e2330', borderRadius: 14, padding: '1.25rem', marginBottom: 12 },
    statCard: { background: '#1a1e2b', borderRadius: 12, padding: '1.25rem', textAlign: 'center' },
    th: { fontSize: 12, color: '#555', textAlign: 'left', padding: '8px 12px', borderBottom: '1px solid #1e2330', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 1 },
    td: { fontSize: 13, color: '#ccc', padding: '10px 12px', borderBottom: '1px solid #1a1e2b' },
    btn: (col) => ({ background: col || '#1a2a1a', border: `1px solid ${col ? col : '#4caf50'}`, color: col ? '#fff' : '#4caf50', fontSize: 12, padding: '5px 12px', borderRadius: 7, cursor: 'pointer', marginRight: 6 }),
  };

  const tabs = ['overview', 'bookings', 'technicians', 'users', 'logs', 'settings'];

  return (
    <div style={s.page}>
      {/* Sidebar */}
      <div style={s.sidebar}>
        <div style={{ padding: '0 24px 20px', borderBottom: '1px solid #1e2330', marginBottom: 12 }}>
          <div style={{ fontFamily: 'Syne,sans-serif', fontSize: '1.2rem', fontWeight: 700, color: '#fff' }}>Fix<span style={{ color: '#f5a623' }}>Pro</span></div>
          <div style={{ fontSize: 11, color: '#555', marginTop: 2 }}>Admin Panel</div>
        </div>
        {tabs.map(t => (
          <div key={t} style={s.navItem(tab === t)} onClick={() => setTab(t)}>
            {t === 'overview' ? '📊 Overview' : t === 'bookings' ? '📋 Bookings' : t === 'technicians' ? '🔧 Technicians' : t === 'users' ? '👥 Users' : t === 'logs' ? '📝 Logs' : '⚙️ Settings'}
          </div>
        ))}
        <div style={{ ...s.navItem(false), marginTop: 'auto', position: 'absolute', bottom: 20 }} onClick={() => navigate('/')}>← Back to site</div>
      </div>

      {/* Main */}
      <div style={s.main}>

        {/* Overview */}
        {tab === 'overview' && stats && (
          <>
            <h2 style={{ fontFamily: 'Syne,sans-serif', color: '#fff', marginBottom: 24 }}>Dashboard Overview</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 24 }}>
              {[
                { label: 'Total Users', val: stats.total_users, color: '#5ba8e0' },
                { label: 'Total Bookings', val: stats.total_bookings, color: '#f5a623' },
                { label: 'Completed Jobs', val: stats.completed_bookings, color: '#4caf50' },
                { label: 'Revenue (₹)', val: `₹${parseFloat(stats.total_revenue).toLocaleString()}`, color: '#f5a623' },
                { label: 'Verified Techs', val: stats.verified_technicians, color: '#4caf50' },
                { label: 'Pending Verification', val: stats.pending_verification, color: '#ff9800' },
                { label: 'Total Technicians', val: stats.total_technicians, color: '#c580e0' },
                { label: "Today's Bookings", val: stats.bookings_today, color: '#5ba8e0' },
              ].map(({ label, val, color }) => (
                <div key={label} style={s.statCard}>
                  <div style={{ fontSize: 26, fontWeight: 700, color, fontFamily: 'Syne,sans-serif' }}>{val}</div>
                  <div style={{ fontSize: 12, color: '#666', marginTop: 4 }}>{label}</div>
                </div>
              ))}
            </div>
            {stats.pending_verification > 0 && (
              <div style={{ background: '#221f14', border: '1px solid #f5a623', borderRadius: 12, padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ color: '#f5a623', fontSize: 14 }}>⚠ {stats.pending_verification} technician(s) waiting for verification</span>
                <button style={s.btn()} onClick={() => { setTab('technicians'); setTechFilter('pending'); }}>Review Now →</button>
              </div>
            )}
          </>
        )}

        {/* Bookings */}
        {tab === 'bookings' && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
              <h2 style={{ fontFamily: 'Syne,sans-serif', color: '#fff' }}>All Bookings</h2>
              <div style={{ display: 'flex', gap: 8 }}>
                {['', 'pending', 'confirmed', 'completed', 'cancelled'].map(s => (
                  <button key={s} onClick={() => setBookingFilter(s)} style={{
                    padding: '7px 14px', borderRadius: 8, fontSize: 12, border: '1px solid',
                    background: bookingFilter === s ? '#221f14' : 'transparent',
                    color: bookingFilter === s ? '#f5a623' : '#666',
                    borderColor: bookingFilter === s ? '#f5a623' : '#2a2e3d',
                  }}>{s || 'All'}</button>
                ))}
              </div>
            </div>
            {loading ? <div style={{ textAlign: 'center', padding: '3rem' }}><span className="spinner" /></div> : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', background: '#131720', borderRadius: 14, overflow: 'hidden' }}>
                  <thead>
                    <tr>{['Ref', 'Customer', 'Service', 'Date/Time', 'Technician', 'Status', 'Payment', 'Actions'].map(h => <th key={h} style={s.th}>{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {bookings.map(b => (
                      <tr key={b.id}>
                        <td style={{ ...s.td, color: '#f5a623', fontWeight: 600 }}>{b.booking_ref}</td>
                        <td style={s.td}>{b.customer_name}<br /><span style={{ fontSize: 11, color: '#555' }}>{b.customer_phone}</span></td>
                        <td style={s.td}>{b.service_name}<br /><span style={{ fontSize: 11, color: '#555', textTransform: 'capitalize' }}>{b.category}</span></td>
                        <td style={s.td}>{b.scheduled_date}<br /><span style={{ fontSize: 11, color: '#555' }}>{b.scheduled_time}</span></td>
                        <td style={s.td}>{b.technician_name || <span style={{ color: '#555' }}>Unassigned</span>}</td>
                        <td style={s.td}><span className={`badge ${STATUS_COLORS[b.status]}`} style={{ textTransform: 'capitalize' }}>{b.status?.replace('_', ' ')}</span></td>
                        <td style={s.td}><span className={`badge ${b.payment_status === 'paid' ? 'badge-success' : 'badge-warning'}`}>{b.payment_status}</span></td>
                        <td style={s.td}>
                          {!b.technician_id && <button style={s.btn()} onClick={() => openAssign(b)}>Assign</button>}
                          {b.status === 'pending' && <button style={s.btn('#1a2030')} onClick={() => updateBookingStatus(b.id, 'confirmed')}>Confirm</button>}
                          {b.status !== 'cancelled' && b.status !== 'completed' && (
                            <button style={s.btn('#2a1a1a')} onClick={() => updateBookingStatus(b.id, 'cancelled')}>Cancel</button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {/* Technicians */}
        {tab === 'technicians' && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
              <h2 style={{ fontFamily: 'Syne,sans-serif', color: '#fff' }}>Technicians</h2>
              <div style={{ display: 'flex', gap: 8 }}>
                {['pending', 'verified', 'rejected'].map(f => (
                  <button key={f} onClick={() => setTechFilter(f)} style={{
                    padding: '7px 14px', borderRadius: 8, fontSize: 12, border: '1px solid',
                    background: techFilter === f ? '#221f14' : 'transparent',
                    color: techFilter === f ? '#f5a623' : '#666',
                    borderColor: techFilter === f ? '#f5a623' : '#2a2e3d',
                    textTransform: 'capitalize'
                  }}>{f}</button>
                ))}
              </div>
            </div>
            {loading ? <div style={{ textAlign: 'center', padding: '3rem' }}><span className="spinner" /></div> :
              technicians.map(t => (
                <div key={t.id} style={s.card}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                      <div style={{ width: 44, height: 44, borderRadius: '50%', background: '#1a2a3a', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: '#5ba8e0', fontSize: 16 }}>
                        {t.name?.charAt(0)}
                      </div>
                      <div>
                        <div style={{ fontWeight: 600, color: '#fff', fontSize: 15 }}>{t.name}</div>
                        <div style={{ fontSize: 12, color: '#666' }}>{t.email} · {t.phone}</div>
                        <div style={{ fontSize: 12, color: '#888', marginTop: 4 }}>
                          {t.experience_years} yrs exp · Skills: {(t.skills || []).join(', ')}
                        </div>
                        {t.bio && <div style={{ fontSize: 12, color: '#555', marginTop: 4, maxWidth: 500 }}>{t.bio}</div>}
                        <div style={{ fontSize: 11, color: '#444', marginTop: 4 }}>
                          Registered: {new Date(t.registered_at).toLocaleDateString()}
                          {t.address && ` · ${t.address.slice(0, 50)}...`}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
                      <span className={`badge ${VERIFY_COLORS[t.verification_status]}`} style={{ textTransform: 'capitalize' }}>{t.verification_status}</span>
                      {t.verification_status === 'pending' && (
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button style={s.btn()} onClick={() => verifyTech(t.id, 'approve')}>✓ Approve</button>
                          <button style={{ ...s.btn(), borderColor: '#ef5350', color: '#ef5350', background: '#2a1a1a' }}
                            onClick={() => setRejectModal(t.id)}>✗ Reject</button>
                        </div>
                      )}
                      {t.verification_status === 'verified' && (
                        <button style={{ ...s.btn(), borderColor: '#ef5350', color: '#ef5350', background: '#2a1a1a' }}
                          onClick={() => verifyTech(t.id, 'reject', 'Verification revoked by admin')}>Revoke</button>
                      )}
                    </div>
                  </div>
                  {t.rejection_reason && (
                    <div style={{ marginTop: 10, padding: '8px 12px', background: '#2a1a1a', borderRadius: 8, fontSize: 12, color: '#ef5350' }}>
                      Rejection reason: {t.rejection_reason}
                    </div>
                  )}
                </div>
              ))
            }
          </>
        )}

        {/* Users */}
        {tab === 'users' && (
          <>
            <h2 style={{ fontFamily: 'Syne,sans-serif', color: '#fff', marginBottom: 20 }}>All Users</h2>
            <table style={{ width: '100%', borderCollapse: 'collapse', background: '#131720', borderRadius: 14, overflow: 'hidden' }}>
              <thead>
                <tr>{['Name', 'Email', 'Phone', 'Role', 'Joined'].map(h => <th key={h} style={s.th}>{h}</th>)}</tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.id}>
                    <td style={s.td}>{u.name}</td>
                    <td style={s.td}>{u.email}</td>
                    <td style={s.td}>{u.phone}</td>
                    <td style={s.td}><span className={`badge ${u.role === 'admin' ? 'badge-info' : u.role === 'technician' ? 'badge-warning' : 'badge-success'}`} style={{ textTransform: 'capitalize' }}>{u.role}</span></td>
                    <td style={s.td}>{new Date(u.created_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {/* Logs */}
        {tab === 'logs' && (
          <>
            <h2 style={{ fontFamily: 'Syne,sans-serif', color: '#fff', marginBottom: 20 }}>Admin Activity Logs</h2>
            {logs.map(l => (
              <div key={l.id} style={{ ...s.card, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <span style={{ color: '#f5a623', fontSize: 13, fontWeight: 600 }}>{l.action.replace('_', ' ')}</span>
                  <span style={{ color: '#555', fontSize: 12, marginLeft: 12 }}>{l.target}</span>
                  {l.details && <div style={{ fontSize: 12, color: '#666', marginTop: 4 }}>{l.details}</div>}
                  <div style={{ fontSize: 11, color: '#444', marginTop: 4 }}>by {l.admin_name}</div>
                </div>
                <div style={{ fontSize: 11, color: '#444' }}>{new Date(l.created_at).toLocaleString()}</div>
              </div>
            ))}
          </>
        )}

        {/* Settings */}
        {tab === 'settings' && (
          <>
            <h2 style={{ fontFamily: 'Syne,sans-serif', color: '#fff', marginBottom: 20 }}>Pricing Settings</h2>
            {settingsLoading ? (
              <div style={{ textAlign: 'center', padding: '3rem' }}><span className="spinner" /></div>
            ) : (
              <div style={{ ...s.card, maxWidth: 620 }}>
                <div style={{ fontSize: 12, color: '#f5a623', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12 }}>
                  Other (Hourly) Rates
                </div>
                <p style={{ fontSize: 13, color: '#666', marginBottom: 16 }}>
                  These rates are used when users choose the "Other (Hourly)" booking option.
                </p>

                <div className="grid-2" style={{ marginBottom: 14 }}>
                  <div>
                    <label style={{ fontSize: 12, color: '#888', display: 'block', marginBottom: 6 }}>Plumbing (₹/hour)</label>
                    <input
                      type="number"
                      min="1"
                      value={hourlyRates.plumbing}
                      onChange={e => setHourlyRates(r => ({ ...r, plumbing: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: 12, color: '#888', display: 'block', marginBottom: 6 }}>Electrical (₹/hour)</label>
                    <input
                      type="number"
                      min="1"
                      value={hourlyRates.electrical}
                      onChange={e => setHourlyRates(r => ({ ...r, electrical: e.target.value }))}
                    />
                  </div>
                </div>

                <button className="btn-primary" disabled={settingsSaving} style={{ width: 'auto', padding: '10px 20px' }} onClick={saveSettings}>
                  {settingsSaving ? <span className="spinner" /> : 'Save Rates'}
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Reject Modal */}
      {rejectModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 200 }}>
          <div style={{ background: '#131720', border: '1px solid #1e2330', borderRadius: 16, padding: '2rem', width: 400 }}>
            <h3 style={{ color: '#fff', marginBottom: 16 }}>Reject Technician</h3>
            <textarea rows={4} placeholder="Enter rejection reason..." value={rejectReason}
              onChange={e => setRejectReason(e.target.value)}
              style={{ width: '100%', background: '#1a1e2b', border: '1px solid #2a2e3d', borderRadius: 10, padding: 12, color: '#e0e0e0', fontSize: 14, fontFamily: 'inherit', marginBottom: 16 }} />
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => verifyTech(rejectModal, 'reject', rejectReason)}
                style={{ flex: 1, background: '#ef5350', color: '#fff', border: 'none', padding: 12, borderRadius: 10, fontWeight: 600 }}>Confirm Reject</button>
              <button onClick={() => setRejectModal(null)}
                style={{ flex: 1, background: 'transparent', color: '#888', border: '1px solid #2a2e3d', padding: 12, borderRadius: 10 }}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* Assign Modal */}
      {assignModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 200 }}>
          <div style={{ background: '#131720', border: '1px solid #1e2330', borderRadius: 16, padding: '2rem', width: 440 }}>
            <h3 style={{ color: '#fff', marginBottom: 6 }}>Assign Technician</h3>
            <p style={{ color: '#666', fontSize: 13, marginBottom: 16 }}>Booking: {assignModal.booking_ref} — {assignModal.service_name}</p>
            <select value={selectedTech} onChange={e => setSelectedTech(e.target.value)}
              style={{ width: '100%', background: '#1a1e2b', border: '1px solid #2a2e3d', borderRadius: 10, padding: 12, color: '#e0e0e0', fontSize: 14, marginBottom: 16 }}>
              <option value="">Select a technician...</option>
              {availableTechs.map(t => (
                <option key={t.id} value={t.id}>{t.name} — {t.rating ? parseFloat(t.rating).toFixed(1) : '0.0'}★ — {t.total_jobs} jobs</option>
              ))}
            </select>
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={assignTech} disabled={!selectedTech}
                style={{ flex: 1, background: '#f5a623', color: '#0d0f14', border: 'none', padding: 12, borderRadius: 10, fontWeight: 600 }}>Assign</button>
              <button onClick={() => setAssignModal(null)}
                style={{ flex: 1, background: 'transparent', color: '#888', border: '1px solid #2a2e3d', padding: 12, borderRadius: 10 }}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
