const nodemailer = require('nodemailer');

const mailProvider = (process.env.MAIL_PROVIDER || 'smtp').toLowerCase();
const resendApiKey = process.env.RESEND_API_KEY || '';
const resendFrom = process.env.RESEND_FROM || process.env.EMAIL_USER || '';
const smtpHost = process.env.SMTP_HOST || 'smtp.gmail.com';
const smtpPort = Number(process.env.SMTP_PORT || 465);
const smtpSecure = String(process.env.SMTP_SECURE || (smtpPort === 465 ? 'true' : 'false')) === 'true';
const smtpUser = process.env.EMAIL_USER || '';
const smtpPass = (process.env.EMAIL_PASS || '').replace(/\s+/g, '');

const transporter = nodemailer.createTransport({
  host: smtpHost,
  port: smtpPort,
  secure: smtpSecure,
  auth: {
    user: smtpUser,
    pass: smtpPass,
  },
  connectionTimeout: 15000,
  greetingTimeout: 15000,
  socketTimeout: 20000,
});

const templates = {
  bookingConfirmed: (name, ref, service, date, time) => ({
    subject: `✅ Booking Confirmed — ${ref}`,
    html: `
      <div style="font-family:sans-serif;max-width:500px;margin:0 auto;background:#0d0f14;color:#e8e8e8;border-radius:12px;overflow:hidden">
        <div style="background:#f5a623;padding:20px 28px">
          <h2 style="margin:0;color:#0d0f14;font-size:20px">Booking Confirmed!</h2>
        </div>
        <div style="padding:28px">
          <p>Hi <strong>${name}</strong>,</p>
          <p>Your booking has been confirmed. Here are your details:</p>
          <table style="width:100%;border-collapse:collapse;margin:16px 0">
            <tr><td style="padding:8px 0;color:#888">Booking Ref</td><td style="color:#f5a623;font-weight:bold">${ref}</td></tr>
            <tr><td style="padding:8px 0;color:#888">Service</td><td>${service}</td></tr>
            <tr><td style="padding:8px 0;color:#888">Date</td><td>${date}</td></tr>
            <tr><td style="padding:8px 0;color:#888">Time</td><td>${time}</td></tr>
          </table>
          <p style="color:#888;font-size:13px">Our technician will arrive at your location at the scheduled time.</p>
          <p style="color:#888;font-size:13px">Thank you for choosing FixPro!</p>
        </div>
      </div>`
  }),

  technicianAssigned: (name, ref, techName, techPhone, date, time) => ({
    subject: `🔧 Technician Assigned — ${ref}`,
    html: `
      <div style="font-family:sans-serif;max-width:500px;margin:0 auto;background:#0d0f14;color:#e8e8e8;border-radius:12px;overflow:hidden">
        <div style="background:#f5a623;padding:20px 28px">
          <h2 style="margin:0;color:#0d0f14;font-size:20px">Technician Assigned</h2>
        </div>
        <div style="padding:28px">
          <p>Hi <strong>${name}</strong>,</p>
          <p>A verified technician has been assigned to your booking <strong>${ref}</strong>.</p>
          <table style="width:100%;border-collapse:collapse;margin:16px 0">
            <tr><td style="padding:8px 0;color:#888">Technician</td><td>${techName}</td></tr>
            <tr><td style="padding:8px 0;color:#888">Contact</td><td style="color:#f5a623">${techPhone}</td></tr>
            <tr><td style="padding:8px 0;color:#888">Date</td><td>${date}</td></tr>
            <tr><td style="padding:8px 0;color:#888">Time</td><td>${time}</td></tr>
          </table>
          <p style="color:#888;font-size:13px">You can contact your technician directly if needed.</p>
        </div>
      </div>`
  }),

  jobCompleted: (name, ref, service, amount) => ({
    subject: `🎉 Job Completed — ${ref}`,
    html: `
      <div style="font-family:sans-serif;max-width:500px;margin:0 auto;background:#0d0f14;color:#e8e8e8;border-radius:12px;overflow:hidden">
        <div style="background:#4caf50;padding:20px 28px">
          <h2 style="margin:0;color:#fff;font-size:20px">Job Completed!</h2>
        </div>
        <div style="padding:28px">
          <p>Hi <strong>${name}</strong>,</p>
          <p>Your <strong>${service}</strong> job (${ref}) has been completed.</p>
          <p style="font-size:18px">Amount paid: <strong style="color:#f5a623">₹${amount}</strong></p>
          <p style="color:#888;font-size:13px">Please rate your experience to help us improve.</p>
          <p style="color:#888;font-size:13px">Thank you for choosing FixPro!</p>
        </div>
      </div>`
  }),

  verificationApproved: (name) => ({
    subject: '✅ Your FixPro Technician Account is Verified!',
    html: `
      <div style="font-family:sans-serif;max-width:500px;margin:0 auto;background:#0d0f14;color:#e8e8e8;border-radius:12px;overflow:hidden">
        <div style="background:#f5a623;padding:20px 28px">
          <h2 style="margin:0;color:#0d0f14;font-size:20px">Account Verified!</h2>
        </div>
        <div style="padding:28px">
          <p>Hi <strong>${name}</strong>,</p>
          <p>Congratulations! Your FixPro technician account has been <strong style="color:#4caf50">verified</strong>.</p>
          <p>You will now appear in customer searches and start receiving job assignments.</p>
          <p style="color:#888;font-size:13px">Log in to your dashboard to update your availability and location.</p>
        </div>
      </div>`
  }),

  verificationRejected: (name, reason) => ({
    subject: '❌ FixPro Technician Verification — Action Required',
    html: `
      <div style="font-family:sans-serif;max-width:500px;margin:0 auto;background:#0d0f14;color:#e8e8e8;border-radius:12px;overflow:hidden">
        <div style="background:#ef5350;padding:20px 28px">
          <h2 style="margin:0;color:#fff;font-size:20px">Verification Issue</h2>
        </div>
        <div style="padding:28px">
          <p>Hi <strong>${name}</strong>,</p>
          <p>Unfortunately your technician verification could not be completed.</p>
          <p><strong>Reason:</strong> ${reason}</p>
          <p style="color:#888;font-size:13px">Please contact support or re-register with correct details.</p>
        </div>
      </div>`
  }),

  paymentConfirmed: (name, ref, amount, paymentId) => ({
    subject: `💳 Payment Confirmed — ${ref}`,
    html: `
      <div style="font-family:sans-serif;max-width:500px;margin:0 auto;background:#0d0f14;color:#e8e8e8;border-radius:12px;overflow:hidden">
        <div style="background:#f5a623;padding:20px 28px">
          <h2 style="margin:0;color:#0d0f14;font-size:20px">Payment Confirmed</h2>
        </div>
        <div style="padding:28px">
          <p>Hi <strong>${name}</strong>,</p>
          <p>Your payment has been received successfully.</p>
          <table style="width:100%;border-collapse:collapse;margin:16px 0">
            <tr><td style="padding:8px 0;color:#888">Booking Ref</td><td style="color:#f5a623">${ref}</td></tr>
            <tr><td style="padding:8px 0;color:#888">Amount</td><td style="color:#4caf50;font-weight:bold">₹${amount}</td></tr>
            <tr><td style="padding:8px 0;color:#888">Payment ID</td><td style="font-size:12px;color:#888">${paymentId}</td></tr>
          </table>
        </div>
      </div>`
  }),

  bookingCompletionOtp: (name, ref, otp, expiryMins) => ({
    subject: `🔐 Service Completion OTP — ${ref}`,
    html: `
      <div style="font-family:sans-serif;max-width:500px;margin:0 auto;background:#0d0f14;color:#e8e8e8;border-radius:12px;overflow:hidden">
        <div style="background:#f5a623;padding:20px 28px">
          <h2 style="margin:0;color:#0d0f14;font-size:20px">Completion OTP</h2>
        </div>
        <div style="padding:28px">
          <p>Hi <strong>${name}</strong>,</p>
          <p>Your technician requested OTP verification to mark booking <strong>${ref}</strong> as completed.</p>
          <p style="font-size:13px;color:#888">Share this OTP only after service is fully completed.</p>
          <div style="margin:18px 0;padding:14px;border:1px dashed #2a2e3d;border-radius:10px;text-align:center;background:#111522">
            <div style="font-size:12px;color:#777;margin-bottom:6px">Your OTP</div>
            <div style="font-size:30px;letter-spacing:4px;color:#f5a623;font-weight:700">${otp}</div>
          </div>
          <p style="font-size:12px;color:#888">This OTP expires in ${expiryMins} minutes.</p>
          <p style="font-size:12px;color:#888">If you did not request this, contact FixPro support.</p>
        </div>
      </div>`
  }),
};

const sendEmail = async (to, templateFn) => {
  const { subject, html } = templateFn;

  if (mailProvider === 'resend') {
    if (!resendApiKey || !resendFrom) {
      return { ok: false, error: 'RESEND_API_KEY/RESEND_FROM not set in .env' };
    }

    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ from: resendFrom, to: [to], subject, html })
      });

      if (!response.ok) {
        const body = await response.text();
        console.error(`📧 Resend failed (${response.status}): ${body}`);
        return { ok: false, error: `Resend API error ${response.status}` };
      }

      console.log(`📧 Email sent via Resend to ${to}: ${subject}`);
      return { ok: true };
    } catch (err) {
      console.error('📧 Resend request failed:', err.message);
      return { ok: false, error: err.message };
    }
  }

  if (!smtpUser || !smtpPass) {
    console.log('📧 Email skipped — EMAIL_USER/EMAIL_PASS not set in .env');
    return { ok: false, error: 'EMAIL_USER/EMAIL_PASS not set in .env' };
  }

  try {
    await transporter.sendMail({
      from: `"FixPro" <${smtpUser}>`,
      to, subject, html
    });
    console.log(`📧 Email sent to ${to}: ${subject}`);
    return { ok: true };
  } catch (err) {
    console.error(`📧 Email failed (${smtpHost}:${smtpPort}, secure=${smtpSecure}):`, err.message);
    return { ok: false, error: err.message };
  }
};

const verifyMailer = async () => {
  if (mailProvider === 'resend') {
    if (!resendApiKey || !resendFrom) {
      return {
        ok: false,
        reason: 'RESEND_API_KEY/RESEND_FROM missing',
        provider: 'resend'
      };
    }

    try {
      const response = await fetch('https://api.resend.com/domains', {
        method: 'GET',
        headers: { Authorization: `Bearer ${resendApiKey}` }
      });

      if (!response.ok) {
        const body = await response.text();
        return {
          ok: false,
          reason: `Resend API error ${response.status}: ${body}`,
          provider: 'resend'
        };
      }

      return { ok: true, provider: 'resend', from: resendFrom };
    } catch (err) {
      return { ok: false, reason: err.message, provider: 'resend' };
    }
  }

  if (!smtpUser || !smtpPass) {
    return {
      ok: false,
      reason: 'EMAIL_USER/EMAIL_PASS missing',
      host: smtpHost,
      port: smtpPort,
      secure: smtpSecure,
      provider: 'smtp'
    };
  }

  try {
    await transporter.verify();
    return { ok: true, host: smtpHost, port: smtpPort, secure: smtpSecure, provider: 'smtp' };
  } catch (err) {
    return {
      ok: false,
      reason: err.message,
      host: smtpHost,
      port: smtpPort,
      secure: smtpSecure,
      provider: 'smtp'
    };
  }
};

module.exports = { sendEmail, templates, verifyMailer };
