import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const styles = {
  nav: { display:'flex', alignItems:'center', justifyContent:'space-between', padding:'1rem 2rem', borderBottom:'1px solid #1e2330', background:'#0d0f14', position:'sticky', top:0, zIndex:100 },
  logo: { fontFamily:'Syne,sans-serif', fontSize:'1.3rem', fontWeight:700, color:'#fff' },
  logoSpan: { color:'#f5a623' },
  links: { display:'flex', alignItems:'center', gap:'1.5rem' },
  link: { fontSize:13, color:'#888', transition:'color .2s' },
  userInfo: { fontSize:13, color:'#ccc' },
  logoutBtn: { background:'transparent', border:'1px solid #2a2e3d', color:'#888', fontSize:13, padding:'7px 16px', borderRadius:8 },
  loginBtn: { background:'#f5a623', color:'#0d0f14', fontWeight:600, fontSize:13, padding:'8px 18px', borderRadius:8 },
};

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => { logout(); navigate('/'); };

  return (
    <nav style={styles.nav}>
      <Link to="/" style={styles.logo}>Fix<span style={styles.logoSpan}>Pro</span></Link>
      <div style={styles.links}>
        {user ? (
          <>
            <span style={styles.userInfo}>Hi, {user.name.split(' ')[0]}</span>
            <Link to="/faq" style={styles.link}>FAQ</Link>
            <Link
              to={user.role === 'admin' ? '/admin' : user.role === 'technician' ? '/tech-dashboard' : '/dashboard'}
              style={styles.link}
            >
              Dashboard
            </Link>
            <button style={styles.logoutBtn} onClick={handleLogout}>Logout</button>
          </>
        ) : (
          <>
            <Link to="/faq" style={styles.link}>FAQ</Link>
            <Link to="/login" style={styles.link}>Login</Link>
            <button style={styles.loginBtn} onClick={() => navigate('/register')}>Sign Up</button>
          </>
        )}
      </div>
    </nav>
  );
}
