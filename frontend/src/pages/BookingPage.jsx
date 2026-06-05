import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';

const STEPS = ['Service', 'Schedule', 'Location', 'Technician', 'Confirm'];

const subOpts = {
  plumbing: ['Tap Leak','Pipe Burst','Drain Block','Water Heater','Toilet Flush','Shower Issue'],
  electrical: ['Power Cut','Fan Repair','Switch/Socket','Light Fitting','AC Wiring','Inverter/UPS']
};

const TIMES = ['08:00 AM','10:00 AM','12:00 PM','02:00 PM','04:00 PM','06:00 PM','07:00 PM','08:30 PM'];
const HOURLY_RATES = { plumbing: 299, electrical: 349 };

export default function BookingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [services, setServices] = useState([]);
  const [cart, setCart] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [locLoading, setLocLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [bookingRefs, setBookingRefs] = useState([]);
  const [done, setDone] = useState(false);

  const [sel, setSel] = useState({
    category: '', serviceId: '', issue: '',
    isHourlyOther: false, requestedHours: 1, customIssue: '',
    date: '', time: '',
    address: '', flat: '', building: '', street: '', city: '', pin: '',
    latitude: null, longitude: null,
    techId: '', techName: '',
    payment: 'cash'
  });

  useEffect(() => { api.get('/services').then(r => setServices(r.data.services)); }, []);

  const selectedService = services.find(sv => String(sv.id) === String(sel.serviceId));
  const listedServiceFee = Number(selectedService?.base_price || 0);
  const hourlyServiceFee = Number((Number(HOURLY_RATES[sel.category] || 0) * Number(sel.requestedHours || 1)).toFixed(2));
  const serviceFee = sel.isHourlyOther ? hourlyServiceFee : listedServiceFee;
  const gstAmount = Number((serviceFee * 0.18).toFixed(2));
  const totalAmount = Number((serviceFee + gstAmount).toFixed(2));
  const canAddCurrentService = sel.category && (sel.isHourlyOther
    ? Number(sel.requestedHours) >= 1 && sel.customIssue.trim().length >= 3
    : !!sel.serviceId);
  const categoriesInCart = Array.from(new Set(cart.map(i => i.category)));
  const hasMixedCategories = categoriesInCart.length > 1;
  const cartServiceFee = Number(cart.reduce((sum, item) => sum + Number(item.serviceFee || 0), 0).toFixed(2));
  const cartGst = Number((cartServiceFee * 0.18).toFixed(2));
  const cartTotal = Number((cartServiceFee + cartGst).toFixed(2));

  const addToCart = () => {
    if (!canAddCurrentService) return;

    const item = {
      id: Date.now() + Math.random(),
      category: sel.category,
      serviceId: sel.isHourlyOther ? null : sel.serviceId,
      issue: sel.isHourlyOther ? sel.customIssue.trim() : sel.issue,
      isHourlyOther: sel.isHourlyOther,
      requestedHours: sel.isHourlyOther ? Number(sel.requestedHours) : null,
      customIssue: sel.isHourlyOther ? sel.customIssue.trim() : null,
      serviceName: sel.isHourlyOther ? `Other (Hourly) - ${sel.category}` : selectedService?.name,
      serviceFee
    };

    if (!item.isHourlyOther && !item.serviceId) return;

    setCart(prev => [...prev, item]);
    setSel(s => ({
      ...s,
      serviceId: '',
      issue: '',
      isHourlyOther: false,
      requestedHours: 1,
      customIssue: ''
    }));
  };

  const removeFromCart = (id) => {
    setCart(prev => prev.filter(item => item.id !== id));
  };

  const getDates = () => {
    const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
    return Array.from({length:7}, (_,i) => {
      const d = new Date(); d.setDate(d.getDate()+i);
      return { label: days[d.getDay()], num: d.getDate(), full: d.toISOString().split('T')[0] };
    });
  };

  const useLocation = () => {
    if (!navigator.geolocation) return alert('Geolocation not supported');
    setLocLoading(true);
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const { latitude, longitude } = pos.coords;
      try {
        const r = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`);
        const d = await r.json();
        const addr = d.address || {};
        setSel(s => ({
          ...s, latitude, longitude,
          city: addr.city || addr.town || addr.village || '',
          street: addr.road || addr.suburb || '',
          pin: addr.postcode || '',
          address: d.display_name
        }));
      } catch {
        setSel(s => ({ ...s, latitude, longitude, address: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}` }));
      }
      setLocLoading(false);
    }, () => { alert('Location denied'); setLocLoading(false); });
  };

  const loadTechs = async () => {
    try {
      const params = new URLSearchParams();
      if (!hasMixedCategories && categoriesInCart[0]) params.append('category', categoriesInCart[0]);
      if (sel.latitude) params.append('lat', sel.latitude);
      if (sel.longitude) params.append('lng', sel.longitude);
      const r = await api.get(`/technicians?${params}`);
      setTechnicians(r.data.technicians);
    } catch {}
  };

  const next = async () => {
    if (step === 2) await loadTechs();
    setStep(s => s + 1);
  };
  const back = () => setStep(s => s - 1);

  const submit = async () => {
    if (!user) { navigate('/login'); return; }
    if (cart.length === 0) { return; }
    setSubmitting(true);
    try {
      const fullAddress = [sel.flat, sel.building, sel.street, sel.city, sel.pin].filter(Boolean).join(', ');
      const refs = [];
      for (const item of cart) {
        const r = await api.post('/bookings', {
          service_id: item.isHourlyOther ? null : item.serviceId,
          technician_id: hasMixedCategories ? null : (sel.techId || null),
          issue_description: item.issue,
          custom_issue: item.isHourlyOther ? item.customIssue : null,
          category: item.category,
          is_hourly_other: item.isHourlyOther,
          requested_hours: item.isHourlyOther ? Number(item.requestedHours) : null,
          scheduled_date: sel.date,
          scheduled_time: sel.time,
          address: fullAddress || sel.address,
          latitude: sel.latitude,
          longitude: sel.longitude,
          payment_method: sel.payment
        });
        refs.push(r.data.booking.booking_ref);
      }

      setBookingRefs(refs);
      setDone(true);
    } catch (e) {
      alert(e.response?.data?.message || 'Booking failed');
    }
    setSubmitting(false);
  };

  const s = { card: { background:'#131720', border:'1px solid #1e2330', borderRadius:16, padding:'1.5rem', marginBottom:'1.25rem' },
    label: { fontSize:12, fontWeight:600, color:'#f5a623', textTransform:'uppercase', letterSpacing:1, marginBottom:10, display:'block' } };

  if (done) return (
    <div style={{ textAlign:'center', padding:'4rem 2rem' }}>
      <div style={{ fontSize:56, marginBottom:16 }}>✅</div>
      <h2 style={{ fontFamily:'Syne,sans-serif', fontSize:'1.8rem', color:'#fff', marginBottom:8 }}>Booking Confirmed!</h2>
      <p style={{ color:'#666', marginBottom:24 }}>{bookingRefs.length} service booking(s) confirmed for your selected slot.</p>
      <div style={{ ...s.card, maxWidth:320, margin:'0 auto 24px' }}>
        <div style={{ fontSize:13, color:'#888' }}>Booking IDs</div>
        <div style={{ marginTop:8 }}>
          {bookingRefs.map(ref => (
            <div key={ref} style={{ fontSize:18, fontWeight:700, color:'#f5a623', fontFamily:'Syne,sans-serif', marginTop:4 }}>{ref}</div>
          ))}
        </div>
        <div style={{ marginTop:12, fontSize:13, color:'#555' }}>SMS confirmation sent</div>
      </div>
      <button className="btn-primary" style={{ maxWidth:220, margin:'0 auto', display:'block' }} onClick={() => navigate('/dashboard')}>View My Bookings</button>
    </div>
  );

  return (
    <div className="page">
      <div style={{ marginBottom:8 }}><span style={{ fontSize:12, color:'#555' }}>Home › </span><span style={{ fontSize:12, color:'#f5a623' }}>Book a Service</span></div>
      <h1 style={{ fontFamily:'Syne,sans-serif', fontSize:'2rem', color:'#fff', marginBottom:4 }}>Book a Professional</h1>
      <p style={{ color:'#666', fontSize:14, marginBottom:24 }}>Certified technicians at your doorstep</p>

      {/* Steps */}
      <div style={{ display:'flex', alignItems:'center', marginBottom:32 }}>
        {STEPS.map((label,i) => (
          <React.Fragment key={i}>
            <div style={{ display:'flex', alignItems:'center', gap:8 }}>
              <div style={{ width:28, height:28, borderRadius:'50%', display:'flex', alignItems:'center', justifyContent:'center',
                fontSize:12, fontWeight:600, flexShrink:0,
                background: i < step ? '#f5a623' : i === step ? '#fff' : '#1e2330',
                color: i < step || i === step ? '#0d0f14' : '#555',
                border: i >= step && i !== step ? '1px solid #2a2e3d' : 'none' }}>{i+1}</div>
              <span style={{ fontSize:12, color: i <= step ? '#ccc' : '#444' }}>{label}</span>
            </div>
            {i < STEPS.length-1 && <div style={{ flex:1, height:1, background:'#1e2330', minWidth:16, margin:'0 8px' }} />}
          </React.Fragment>
        ))}
      </div>

      {/* Step 0: Service */}
      {step === 0 && (
        <>
          <div style={s.card}>
            <span style={s.label}>Choose Category</span>
            <div className="grid-2">
              {['plumbing','electrical'].map(cat => (
                <div key={cat} onClick={() => setSel(s=>({...s,category:cat,serviceId:'',issue:''}))}
                  style={{ border:`1.5px solid ${sel.category===cat?'#f5a623':'#1e2330'}`, background: sel.category===cat?'#1a1e2b':'transparent',
                    borderRadius:12, padding:'1rem', cursor:'pointer', display:'flex', alignItems:'center', gap:12, transition:'all .2s' }}>
                  <div style={{ fontSize:28 }}>{cat==='plumbing'?'🔧':'⚡'}</div>
                  <div>
                    <div style={{ fontWeight:500, textTransform:'capitalize' }}>{cat}</div>
                    <div style={{ fontSize:12, color:'#666' }}>From ₹{cat==='plumbing'?'299':'349'}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          {sel.category && (
            <div style={s.card}>
              <span style={s.label}>Select Service</span>
              <div style={{ display:'flex', flexWrap:'wrap', gap:8, marginBottom:16 }}>
                {services.filter(sv => sv.category === sel.category && sv.name !== 'Other (Hourly)').map(sv => (
                  <button key={sv.id} onClick={()=>setSel(s=>({...s,serviceId:sv.id,issue:sv.name,isHourlyOther:false,customIssue:'',requestedHours:1}))}
                    style={{ padding:'8px 14px', borderRadius:8, fontSize:13, border:'1px solid',
                      background: sel.serviceId===sv.id && !sel.isHourlyOther?'#221f14':'transparent',
                      color: sel.serviceId===sv.id && !sel.isHourlyOther?'#f5a623':'#666',
                      borderColor: sel.serviceId===sv.id && !sel.isHourlyOther?'#f5a623':'#2a2e3d' }}>
                    {sv.name} — ₹{sv.base_price}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setSel(s => ({ ...s, serviceId: '', issue: 'Other', isHourlyOther: true }))}
                  style={{
                    padding:'8px 14px', borderRadius:8, fontSize:13, border:'1px solid',
                    background: sel.isHourlyOther ? '#221f14' : 'transparent',
                    color: sel.isHourlyOther ? '#f5a623' : '#666',
                    borderColor: sel.isHourlyOther ? '#f5a623' : '#2a2e3d'
                  }}
                >
                  Other (Hourly) — ₹{HOURLY_RATES[sel.category] || 0}/hr
                </button>
              </div>

              {sel.isHourlyOther && (
                <div style={{ border:'1px solid #2a2e3d', borderRadius:12, padding:'1rem' }}>
                  <div className="grid-2" style={{ marginBottom:10 }}>
                    <div>
                      <span style={s.label}>Estimated Hours</span>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={sel.requestedHours}
                        onChange={e => setSel(st => ({ ...st, requestedHours: Math.max(1, Number(e.target.value || 1)) }))}
                      />
                    </div>
                    <div>
                      <span style={s.label}>Hourly Rate</span>
                      <div style={{ height: 44, border:'1px solid #2a2e3d', borderRadius:10, display:'flex', alignItems:'center', padding:'0 12px', color:'#f5a623' }}>
                        ₹{HOURLY_RATES[sel.category] || 0}/hour
                      </div>
                    </div>
                  </div>
                  <span style={s.label}>Describe Your Issue</span>
                  <textarea
                    rows={3}
                    placeholder="Describe the problem not listed above..."
                    value={sel.customIssue}
                    onChange={e => setSel(st => ({ ...st, customIssue: e.target.value }))}
                  />
                </div>
              )}

              {canAddCurrentService && (
                <div style={{ marginTop:14, display:'flex', justifyContent:'space-between', alignItems:'center', gap:12 }}>
                  <div style={{ fontSize:13, color:'#888' }}>
                    Current selection: ₹{serviceFee} + GST ₹{gstAmount} = <span style={{ color:'#f5a623' }}>₹{totalAmount}</span>
                  </div>
                  <button className="btn-outline" type="button" style={{ width:'auto', padding:'10px 14px' }} onClick={addToCart}>
                    + Add to Cart
                  </button>
                </div>
              )}
            </div>
          )}

          {cart.length > 0 && (
            <div style={s.card}>
              <span style={s.label}>Cart ({cart.length})</span>
              {cart.map((item, idx) => (
                <div key={item.id} style={{ display:'flex', justifyContent:'space-between', gap:12, padding:'10px 0', borderBottom:'1px solid #1e2330' }}>
                  <div>
                    <div style={{ color:'#ddd', fontSize:14 }}>{idx + 1}. {item.serviceName}</div>
                    <div style={{ color:'#666', fontSize:12, textTransform:'capitalize' }}>{item.category} • {item.issue}</div>
                    {item.isHourlyOther && (
                      <div style={{ color:'#777', fontSize:12 }}>{item.requestedHours} hour(s) × ₹{HOURLY_RATES[item.category] || 0}</div>
                    )}
                  </div>
                  <div style={{ textAlign:'right' }}>
                    <div style={{ color:'#f5a623', fontWeight:600, fontSize:14 }}>₹{item.serviceFee}</div>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.id)}
                      style={{ background:'transparent', border:'none', color:'#d86c6c', fontSize:12, cursor:'pointer', padding:0, marginTop:6 }}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
              <div style={{ display:'flex', justifyContent:'space-between', paddingTop:12, fontSize:13, color:'#666' }}>
                <span>Subtotal</span>
                <span>₹{cartServiceFee}</span>
              </div>
              <div style={{ display:'flex', justifyContent:'space-between', paddingTop:6, fontSize:13, color:'#666' }}>
                <span>GST (18%)</span>
                <span>₹{cartGst}</span>
              </div>
              <div style={{ display:'flex', justifyContent:'space-between', paddingTop:8, fontSize:16, fontWeight:700 }}>
                <span>Total</span>
                <span style={{ color:'#f5a623' }}>₹{cartTotal}</span>
              </div>
            </div>
          )}

          <button className="btn-primary" disabled={cart.length === 0} onClick={next}>Continue →</button>
        </>
      )}

      {/* Step 1: Schedule */}
      {step === 1 && (
        <>
          <div style={s.card}>
            <span style={s.label}>Select Date</span>
            <div style={{ display:'flex', gap:8, overflowX:'auto', paddingBottom:4, marginBottom:20 }}>
              {getDates().map(d => (
                <div key={d.full} onClick={()=>setSel(s=>({...s,date:d.full}))}
                  style={{ background: sel.date===d.full?'#221f14':'#1e2330', border:`1px solid ${sel.date===d.full?'#f5a623':'#2a2e3d'}`,
                    borderRadius:10, padding:'8px 14px', cursor:'pointer', textAlign:'center', flexShrink:0, minWidth:64, transition:'all .2s' }}>
                  <div style={{ fontSize:11, color: sel.date===d.full?'#f5a623':'#555' }}>{d.label}</div>
                  <div style={{ fontSize:16, fontWeight:600, color: sel.date===d.full?'#f5a623':'#ccc', margin:'2px 0' }}>{d.num}</div>
                </div>
              ))}
            </div>
            <span style={s.label}>Select Time Slot</span>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:8 }}>
              {TIMES.map(t => (
                <div key={t} onClick={()=>setSel(s=>({...s,time:t}))}
                  style={{ background: sel.time===t?'#221f14':'#1e2330', border:`1px solid ${sel.time===t?'#f5a623':'#2a2e3d'}`,
                    borderRadius:10, padding:'10px 6px', textAlign:'center', cursor:'pointer', transition:'all .2s' }}>
                  <div style={{ fontSize:13, fontWeight:500, color: sel.time===t?'#f5a623':'#ccc' }}>{t}</div>
                </div>
              ))}
            </div>
          </div>
          <div style={{ display:'flex', gap:12 }}>
            <button className="btn-outline" onClick={back}>← Back</button>
            <button className="btn-primary" disabled={!sel.date||!sel.time} onClick={next}>Continue →</button>
          </div>
        </>
      )}

      {/* Step 2: Location */}
      {step === 2 && (
        <>
          <div style={s.card}>
            <span style={s.label}>Your Address</span>
            <div className="grid-2" style={{ marginBottom:10 }}>
              <input placeholder="Flat / House No." value={sel.flat} onChange={e=>setSel(s=>({...s,flat:e.target.value}))} />
              <input placeholder="Building / Floor" value={sel.building} onChange={e=>setSel(s=>({...s,building:e.target.value}))} />
            </div>
            <input placeholder="Street / Area" value={sel.street} onChange={e=>setSel(s=>({...s,street:e.target.value}))} style={{ marginBottom:10 }} />
            <div className="grid-2" style={{ marginBottom:14 }}>
              <input placeholder="City" value={sel.city} onChange={e=>setSel(s=>({...s,city:e.target.value}))} />
              <input placeholder="PIN Code" value={sel.pin} onChange={e=>setSel(s=>({...s,pin:e.target.value}))} />
            </div>
            <button type="button" onClick={useLocation} style={{
              width:'100%', padding:13, background:'#1a1e2b', border:'1px dashed #2a2e3d',
              borderRadius:10, color: sel.latitude?'#4caf50':'#888', fontSize:13, textAlign:'center' }}>
              {locLoading ? '📍 Getting location...' : sel.latitude ? `✅ Location set (${sel.city||'GPS'})` : '📍 Use my current location (auto-fill)'}
            </button>
          </div>
          <div style={{ display:'flex', gap:12 }}>
            <button className="btn-outline" onClick={back}>← Back</button>
            <button className="btn-primary" disabled={!sel.city&&!sel.latitude} onClick={next}>Continue →</button>
          </div>
        </>
      )}

      {/* Step 3: Technician */}
      {step === 3 && (
        <>
          <div style={s.card}>
            <span style={s.label}>Available Technicians</span>
            {hasMixedCategories && (
              <p style={{ color:'#f5a623', fontSize:12, marginBottom:10 }}>
                Mixed-category cart detected. Technician will be auto-assigned per service.
              </p>
            )}
            {technicians.length === 0
              ? <p style={{ color:'#555', textAlign:'center', padding:'2rem' }}>No technicians found nearby. We'll auto-assign one.</p>
              : technicians.map(t => (
                <div key={t.id} onClick={()=>setSel(s=>({...s,techId:t.id,techName:t.name}))}
                  style={{ display:'flex', alignItems:'center', gap:14, padding:'1rem', border:`1.5px solid ${sel.techId===t.id?'#f5a623':'#1e2330'}`,
                    background: sel.techId===t.id?'#1a1e2b':'transparent', borderRadius:12, cursor:'pointer', marginBottom:8, transition:'all .2s' }}>
                  <div style={{ width:44, height:44, borderRadius:'50%', background:'#1a2a3a', display:'flex', alignItems:'center',
                    justifyContent:'center', fontWeight:600, fontSize:15, color:'#5ba8e0', flexShrink:0 }}>
                    {t.name.split(' ').map(n=>n[0]).join('').slice(0,2)}
                  </div>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:14, fontWeight:500 }}>{t.name}
                      {t.is_verified && <span className="badge badge-success" style={{ marginLeft:8 }}>Verified</span>}
                    </div>
                    <div style={{ fontSize:12, color:'#666', marginTop:2 }}>
                      {t.experience_years} yrs exp {t.distance ? `• ${t.distance} km away` : ''} • {t.total_jobs} jobs
                    </div>
                    <div style={{ fontSize:12, color:'#f5a623', marginTop:3 }}>
                      {'★'.repeat(Math.round(parseFloat(t.rating||0)))}{'☆'.repeat(5-Math.round(parseFloat(t.rating||0)))}
                      <span style={{ color:'#555', marginLeft:4 }}>({parseFloat(t.rating||0).toFixed(1)})</span>
                    </div>
                  </div>
                </div>
              ))
            }
          </div>
          <div style={{ display:'flex', gap:12 }}>
            <button className="btn-outline" onClick={back}>← Back</button>
            <button className="btn-primary" onClick={next}>Continue →</button>
          </div>
        </>
      )}

      {/* Step 4: Confirm */}
      {step === 4 && (
        <>
          <div style={s.card}>
            <span style={s.label}>Order Summary</span>
            {cart.map((item, idx) => (
              <div key={item.id} style={{ padding:'8px 0', borderBottom:'1px solid #1e2330' }}>
                <div style={{ display:'flex', justifyContent:'space-between', fontSize:13 }}>
                  <span style={{ color:'#666' }}>{idx + 1}. {item.serviceName}</span>
                  <span style={{ color:'#ccc' }}>₹{item.serviceFee}</span>
                </div>
                <div style={{ marginTop:4, fontSize:12, color:'#555' }}>{item.issue}</div>
              </div>
            ))}
            {[
              ['Date & Time', sel.date && sel.time ? `${sel.date} at ${sel.time}` : '—'],
              ['Technician', hasMixedCategories ? 'Auto-assign per service' : (sel.techName || 'Auto-assign')],
              ['Subtotal', `₹${cartServiceFee}`],
              ['GST (18%)', `₹${cartGst}`],
            ].map(([l,v]) => (
              <div key={l} style={{ display:'flex', justifyContent:'space-between', padding:'9px 0', borderBottom:'1px solid #1e2330', fontSize:13 }}>
                <span style={{ color:'#666' }}>{l}</span>
                <span style={{ color:'#ccc', textTransform:'capitalize' }}>{v}</span>
              </div>
            ))}
            <div style={{ display:'flex', justifyContent:'space-between', padding:'12px 0', fontSize:15, fontWeight:600 }}>
              <span>Total payable</span>
              <span style={{ color:'#f5a623' }}>₹{cartTotal}</span>
            </div>
          </div>
          <div style={s.card}>
            <span style={s.label}>Payment Method</span>
            {['upi','card','cash'].map(p => (
              <label key={p} style={{ display:'flex', alignItems:'center', gap:10, cursor:'pointer', fontSize:14, color:'#ccc', marginBottom:12 }}>
                <input type="radio" name="pay" checked={sel.payment===p} onChange={()=>setSel(s=>({...s,payment:p}))}
                  style={{ width:'auto', accentColor:'#f5a623' }} />
                {p==='upi'?'UPI':p==='card'?'Credit / Debit Card':'Cash on Service'}
              </label>
            ))}
          </div>
          {!user && <p style={{ color:'#f5a623', fontSize:13, marginBottom:12 }}>⚠ You'll be asked to login to confirm your booking.</p>}
          <div style={{ display:'flex', gap:12 }}>
            <button className="btn-outline" onClick={back}>← Back</button>
            <button className="btn-primary" disabled={submitting} onClick={submit}>
              {submitting ? <span className="spinner" /> : 'Confirm Booking ✓'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
