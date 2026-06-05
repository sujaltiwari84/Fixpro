import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const SKILL_OPTIONS = ['plumbing', 'electrical', 'carpentry', 'painting', 'cleaning', 'ac_repair'];

export default function Register() {
  const [role, setRole] = useState('user');
  const [form, setForm] = useState({ name:'', email:'', phone:'', password:'', skills:[], experience_years:'', bio:'' });
  const [locLoading, setLocLoading] = useState(false);
  const [location, setLocation] = useState(null);
  const [error, setError] = useState('');
  const { register, loading } = useAuth();
  const navigate = useNavigate();

  const set = (k, v) => setForm(f => ({...f, [k]: v}));

  const toggleSkill = (s) => {
    setForm(f => ({...f, skills: f.skills.includes(s) ? f.skills.filter(x=>x!==s) : [...f.skills, s]}));
  };

  const getLocation = () => {
    if (!navigator.geolocation) return alert('Geolocation not supported');
    setLocLoading(true);
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const { latitude, longitude } = pos.coords;
      try {
        const r = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`);
        const d = await r.json();
        setLocation({ latitude, longitude, address: d.display_name });
      } catch {
        setLocation({ latitude, longitude, address: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}` });
      }
      setLocLoading(false);
    }, () => { alert('Could not get location'); setLocLoading(false); });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (role === 'technician' && form.skills.length === 0)
      return setError('Please select at least one skill');
    const payload = { ...form, role, ...(location || {}) };
    const res = await register(payload);
    if (res.success) {
      if (res.user.role === 'admin') navigate('/admin');
      else if (res.user.role === 'technician') navigate('/tech-dashboard');
      else navigate('/dashboard');
    }
    else setError(res.message);
  };

  const tabStyle = (r) => ({
    flex:1, padding:'10px', border:'1px solid', borderRadius:10, fontWeight:600, fontSize:14,
    background: role===r ? '#f5a623' : 'transparent',
    color: role===r ? '#0d0f14' : '#888',
    borderColor: role===r ? '#f5a623' : '#2a2e3d',
  });

  return (
    <div style={{ minHeight:'80vh', display:'flex', alignItems:'center', justifyContent:'center', padding:'2rem' }}>
      <div style={{ width:'100%', maxWidth:480 }}>
        <div style={{ textAlign:'center', marginBottom:'2rem' }}>
          <h1 style={{ fontFamily:'Syne,sans-serif', fontSize:'2rem', color:'#fff', marginBottom:8 }}>Create account</h1>
          <p style={{ color:'#666', fontSize:14 }}>Join FixPro today</p>
        </div>
        <div className="card">
          {/* Role toggle */}
          <div style={{ display:'flex', gap:8, marginBottom:20 }}>
            <button style={tabStyle('user')} onClick={() => setRole('user')} type="button">I'm a Customer</button>
            <button style={tabStyle('technician')} onClick={() => setRole('technician')} type="button">I'm a Technician</button>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="grid-2" style={{ marginBottom:14 }}>
              <div>
                <label className="label">Full Name</label>
                <input placeholder="Rahul Sharma" value={form.name} onChange={e=>set('name',e.target.value)} required />
              </div>
              <div>
                <label className="label">Phone</label>
                <input placeholder="9876543210" value={form.phone} onChange={e=>set('phone',e.target.value)} required />
              </div>
            </div>
            <div style={{ marginBottom:14 }}>
              <label className="label">Email</label>
              <input type="email" placeholder="you@email.com" value={form.email} onChange={e=>set('email',e.target.value)} required />
            </div>
            <div style={{ marginBottom:16 }}>
              <label className="label">Password</label>
              <input type="password" placeholder="Min 6 characters" value={form.password} onChange={e=>set('password',e.target.value)} required minLength={6} />
            </div>

            {role === 'technician' && (
              <>
                <div style={{ marginBottom:14 }}>
                  <label className="label">Skills (select all that apply)</label>
                  <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
                    {SKILL_OPTIONS.map(s => (
                      <button type="button" key={s} onClick={()=>toggleSkill(s)} style={{
                        padding:'7px 14px', borderRadius:8, fontSize:13, border:'1px solid',
                        background: form.skills.includes(s) ? '#221f14' : 'transparent',
                        color: form.skills.includes(s) ? '#f5a623' : '#666',
                        borderColor: form.skills.includes(s) ? '#f5a623' : '#2a2e3d',
                      }}>{s.replace('_',' ')}</button>
                    ))}
                  </div>
                </div>
                <div className="grid-2" style={{ marginBottom:14 }}>
                  <div>
                    <label className="label">Experience (years)</label>
                    <input type="number" min="0" max="50" placeholder="5" value={form.experience_years} onChange={e=>set('experience_years',e.target.value)} />
                  </div>
                  <div>
                    <label className="label">Current Location</label>
                    <button type="button" onClick={getLocation} style={{
                      width:'100%', padding:'12px', background:'#1a1e2b', border:'1px dashed #2a2e3d',
                      borderRadius:10, color: location ? '#4caf50' : '#888', fontSize:13
                    }}>
                      {locLoading ? '📍 Getting...' : location ? '✅ Location set' : '📍 Use my location'}
                    </button>
                  </div>
                </div>
                {location && <p style={{ fontSize:12, color:'#555', marginBottom:14 }}>📍 {location.address?.slice(0,60)}...</p>}
                <div style={{ marginBottom:16 }}>
                  <label className="label">Short Bio</label>
                  <textarea rows={3} placeholder="Describe your experience..." value={form.bio} onChange={e=>set('bio',e.target.value)} style={{ resize:'vertical' }} />
                </div>
              </>
            )}

            {error && <p className="error" style={{ marginBottom:12 }}>{error}</p>}
            <button className="btn-primary" type="submit" disabled={loading}>
              {loading ? <span className="spinner" /> : 'Create Account'}
            </button>
          </form>
          <p style={{ textAlign:'center', marginTop:16, fontSize:13, color:'#666' }}>
            Already have an account? <Link to="/login" style={{ color:'#f5a623' }}>Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
