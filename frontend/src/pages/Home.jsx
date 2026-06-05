import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Home() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const services = [
    { icon: '🔧', name: 'Plumbing', desc: 'Leaks, pipes, drain unblocking', price: '₹299', cat: 'plumbing' },
    { icon: '⚡', name: 'Electrical', desc: 'Wiring, fans, switches, AC', price: '₹349', cat: 'electrical' },
  ];

  const steps = [
    { n: '01', title: 'Choose Service', desc: 'Pick your service category and specific issue' },
    { n: '02', title: 'Set Location', desc: 'Enter your address or use GPS to auto-fill' },
    { n: '03', title: 'Pick Slot', desc: 'Choose a date and time that works for you' },
    { n: '04', title: 'Job Done', desc: 'A verified technician arrives and fixes it' },
  ];

  return (
    <div>
      {/* Hero */}
      <div style={{ background: 'linear-gradient(180deg, #131720 0%, #0d0f14 100%)', borderBottom: '1px solid #1e2330', padding: '4rem 2rem 3rem', textAlign: 'center' }}>
        <div style={{ display: 'inline-block', background: '#221f14', border: '1px solid #f5a623', borderRadius: 20, padding: '4px 14px', fontSize: 12, color: '#f5a623', marginBottom: 20 }}>
          🛠 Professional Home Services
        </div>
        <h1 style={{ fontFamily: 'Syne,sans-serif', fontSize: 'clamp(2rem, 5vw, 3.5rem)', fontWeight: 700, color: '#fff', lineHeight: 1.1, marginBottom: 16, maxWidth: 700, margin: '0 auto 16px' }}>
          Expert Technicians,<br /><span style={{ color: '#f5a623' }}>At Your Doorstep</span>
        </h1>
        <p style={{ color: '#666', fontSize: 16, maxWidth: 480, margin: '0 auto 32px' }}>
          Verified plumbers and electricians. Transparent pricing. 90-day service warranty.
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <button className="btn-primary" style={{ width: 'auto', padding: '14px 32px', fontSize: 15 }}
            onClick={() => navigate('/book')}>Book a Service →</button>
          {!user && (
            <button className="btn-outline" style={{ padding: '14px 32px' }}
              onClick={() => navigate('/register?role=technician')}>Join as Technician</button>
          )}
        </div>
        {/* Trust bar */}
        <div style={{ display: 'flex', gap: 28, justifyContent: 'center', flexWrap: 'wrap', marginTop: 36 }}>
          {['✅ Background-verified techs', '⭐ 4.8 avg rating', '🛡 90-day warranty', '📍 GPS-based matching'].map(t => (
            <span key={t} style={{ fontSize: 13, color: '#555' }}>{t}</span>
          ))}
        </div>
      </div>

      {/* Services */}
      <div style={{ maxWidth: 900, margin: '0 auto', padding: '3rem 1.5rem' }}>
        <h2 style={{ fontFamily: 'Syne,sans-serif', fontSize: '1.6rem', color: '#fff', marginBottom: 6 }}>Our Services</h2>
        <p style={{ color: '#666', fontSize: 14, marginBottom: 24 }}>Professional repairs with upfront pricing</p>
        <div className="grid-2">
          {services.map(sv => (
            <div key={sv.name} onClick={() => navigate('/book')}
              style={{ background: '#131720', border: '1px solid #1e2330', borderRadius: 16, padding: '1.5rem', cursor: 'pointer', transition: 'all .2s' }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = '#f5a623'; e.currentTarget.style.background = '#1a1e2b'; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = '#1e2330'; e.currentTarget.style.background = '#131720'; }}>
              <div style={{ fontSize: 36, marginBottom: 12 }}>{sv.icon}</div>
              <div style={{ fontFamily: 'Syne,sans-serif', fontSize: '1.2rem', fontWeight: 600, color: '#fff', marginBottom: 6 }}>{sv.name}</div>
              <div style={{ fontSize: 13, color: '#666', marginBottom: 12 }}>{sv.desc}</div>
              <div style={{ fontSize: 13, color: '#f5a623' }}>Starting {sv.price}</div>
            </div>
          ))}
        </div>
      </div>

      {/* How it works */}
      <div style={{ background: '#131720', borderTop: '1px solid #1e2330', borderBottom: '1px solid #1e2330', padding: '3rem 1.5rem' }}>
        <div style={{ maxWidth: 900, margin: '0 auto' }}>
          <h2 style={{ fontFamily: 'Syne,sans-serif', fontSize: '1.6rem', color: '#fff', marginBottom: 6, textAlign: 'center' }}>How It Works</h2>
          <p style={{ color: '#666', fontSize: 14, marginBottom: 32, textAlign: 'center' }}>Book in under 2 minutes</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 20 }}>
            {steps.map(st => (
              <div key={st.n} style={{ textAlign: 'center' }}>
                <div style={{ fontFamily: 'Syne,sans-serif', fontSize: '2.5rem', fontWeight: 700, color: '#1e2330', marginBottom: 8 }}>{st.n}</div>
                <div style={{ fontWeight: 600, color: '#fff', marginBottom: 6 }}>{st.title}</div>
                <div style={{ fontSize: 13, color: '#666' }}>{st.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* CTA */}
      <div style={{ textAlign: 'center', padding: '3rem 1.5rem' }}>
        <h2 style={{ fontFamily: 'Syne,sans-serif', fontSize: '1.6rem', color: '#fff', marginBottom: 12 }}>Ready to get started?</h2>
        <p style={{ color: '#666', fontSize: 14, marginBottom: 24 }}>Book your first service in minutes.</p>
        <button className="btn-primary" style={{ width: 'auto', padding: '14px 40px' }}
          onClick={() => navigate('/book')}>Book Now →</button>
      </div>
    </div>
  );
}
