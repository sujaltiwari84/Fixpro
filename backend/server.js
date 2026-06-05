require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const { verifyMailer } = require('./config/mailer');
const app = express();

app.use(cors({ origin: 'http://localhost:3000', credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/api/auth',        require('./routes/auth'));
app.use('/api/technicians', require('./routes/technicians'));
app.use('/api/bookings',    require('./routes/bookings'));
app.use('/api/services',    require('./routes/services'));
app.use('/api/payments',    require('./routes/payments'));
app.use('/api/admin',       require('./routes/admin'));

app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date() }));
app.get('/api/health/mail', async (req, res) => {
  const mail = await verifyMailer();
  if (!mail.ok) {
    return res.status(503).json({ success: false, mail });
  }
  return res.json({ success: true, mail });
});
app.use((req, res) => res.status(404).json({ success: false, message: 'Route not found' }));
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ success: false, message: 'Internal server error' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 FixPro API running on http://localhost:${PORT}`));
