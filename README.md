# FixPro — Professional Home Maintenance Booking Platform

**Urban Company-style service booking platform** with real-time technician matching, payment integration, and admin controls. Built with React, Node.js/Express, MySQL, Razorpay, and Nodemailer.

---

## Project Structure

```
fixpro/
├── backend/
│   ├── config/
│   │   ├── db.js              # MySQL connection pool
│   │   ├── mailer.js          # Nodemailer + email templates
│   │   ├── schema.sql         # Database schema + service seeds
│   │   └── phase1_schema.sql  # Payments + admin tables
│   ├── middleware/
│   │   └── auth.js            # JWT auth + role guard (user/technician/admin)
│   ├── routes/
│   │   ├── auth.js            # Register, login, auth check
│   │   ├── bookings.js        # CRUD bookings, status, reviews
│   │   ├── services.js        # List services by category
│   │   ├── technicians.js     # List, distance sort, location update, availability
│   │   ├── payments.js        # Razorpay order + verification + refunds
│   │   └── admin.js           # Dashboard stats, booking mgmt, tech verification, user management
│   ├── .env                   # Environment variables (DB, JWT, Razorpay, Email)
│   ├── package.json
│   └── server.js              # Express app entry point
│
└── frontend/
    ├── public/
    │   └── index.html
    ├── src/
    │   ├── components/
    │   │   └── Navbar.jsx       # Top nav with role-aware dashboard link
    │   ├── context/
    │   │   └── AuthContext.jsx  # Global auth state + login/register/logout
    │   ├── pages/
    │   │   ├── Home.jsx
    │   │   ├── Login.jsx        # Single login for all roles, auto-redirects
    │   │   ├── Register.jsx     # User + Technician registration with GPS
    │   │   ├── BookingPage.jsx  # 5-step wizard: Service→Schedule→Location→Tech→Confirm
    │   │   ├── UserDashboard.jsx        # My bookings + payment status + Pay Now button
    │   │   ├── TechDashboard.jsx        # Jobs, availability toggle, location update
    │   │   ├── AdminPanel.jsx           # Dashboard stats, booking mgmt, tech verification
    │   │   ├── PaymentPage.jsx  # Razorpay checkout integration
    │   │   └── ReviewPage.jsx   # Rating + feedback for completed jobs
    │   ├── utils/
    │   │   └── api.js           # Axios instance with JWT auth interceptor
    │   ├── App.jsx              # Routes + auth-protected route guards
    │   ├── index.js
    │   └── index.css            # Dark theme styling
    └── package.json
```

---

## Setup Instructions

### Step 1 — MySQL Setup

1. Open MySQL Workbench or CLI:
   ```bash
   mysql -u root -p
   ```
2. Run both schema files in order:
   ```sql
   source /path/to/fixpro/backend/config/schema.sql
   source /path/to/fixpro/backend/config/phase1_schema.sql
   ```
   This creates database, tables, seeds services, and creates admin user.

3. **Default Admin Credentials** (after running phase1_schema.sql):
   - Email: `admin@fixpro.com`
   - Password: `admin123`

---

### Step 2 — Backend Setup

```bash
cd fixpro/backend
npm install
```

Edit `.env` and configure all required variables:
```env
# Server
PORT=5001

# MySQL
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=fixpro

# JWT
JWT_SECRET=fixpro_super_secret_jwt_key_change_this_in_production
JWT_EXPIRES_IN=7d

# Razorpay (from https://razorpay.com → Settings → API Keys)
RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxxx
RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxx

# Gmail (use App Password, not real password)
# Get from: Google Account → Security → 2-Step Verification → App Passwords
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password
```

Start backend:
```bash
npm start           # production
# or
npm run dev         # development with nodemon
```

Backend runs at: **http://localhost:5001**

Test health endpoint:
```
GET http://localhost:5001/api/health
```

---

### Step 3 — Frontend Setup

```bash
cd fixpro/frontend
npm install
npm start
```

Frontend runs at: **http://localhost:3000**

The `"proxy": "http://localhost:5001"` in package.json automatically forwards `/api/*` calls to backend.

---

## API Reference

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/register | Register as user or technician |
| POST | /api/auth/login | Login, returns JWT + user data |
| GET | /api/auth/me | Get current authenticated user |

### Services
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/services | List all services |
| GET | /api/services?category=plumbing | Filter by category |

### Technicians
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/technicians | List all verified technicians |
| GET | /api/technicians?category=electrical&lat=19.07&lng=72.87 | Filter + sort by distance |
| GET | /api/technicians/:id | Get single technician profile + reviews |
| PUT | /api/technicians/location | Update GPS location (auth required) |
| PUT | /api/technicians/availability | Toggle availability on/off (auth) |

### Bookings
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/bookings | Create booking (user auth) |
| GET | /api/bookings/my | Get my bookings (user or technician) |
| GET | /api/bookings/:id | Get booking details |
| PATCH | /api/bookings/:id/status | Update booking status (technician/admin) |
| POST | /api/bookings/:id/review | Submit review (completed bookings only) |

### Payments (Razorpay)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/payments/create-order | Create Razorpay order |
| POST | /api/payments/verify | Verify payment signature + update booking |
| POST | /api/payments/refund | Initiate refund for paid booking |
| GET | /api/payments/status/:booking_id | Check payment status |

### Admin
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/admin/stats | Dashboard stats (total users, revenue, etc) |
| GET | /api/admin/bookings | List all bookings (paginated, filterable) |
| PATCH | /api/admin/bookings/:id/assign | Manually assign technician |
| PATCH | /api/admin/bookings/:id/status | Update booking status |
| GET | /api/admin/technicians | List all technicians with verification status |
| PATCH | /api/admin/technicians/:id/verify | Approve or reject technician |
| GET | /api/admin/users | List all users |
| GET | /api/admin/logs | View admin activity logs |
| GET | /api/admin/notifications | Get notifications for logged-in user |

---

## Features Implemented ✓

### Core Features
- **🔐 Authentication** — JWT-based register/login with bcryptjs password hashing
- **👥 Role-Based Access** — User, Technician, Admin dashboards with private route guards
- **📍 GPS Location** — Browser geolocation API + OpenStreetMap reverse geocoding (free, no API key)
- **📏 Distance Sorting** — Haversine formula to find nearest technicians
- **⚙️ Service Categories** — Plumbing, Electrical, and more

### Booking System
- **📋 5-Step Booking Flow** — Service → Schedule → Location → Technician Selection → Confirm
- **🕐 Flexible Scheduling** — Date + time slot selection (7 upcoming days)
- **📝 Issue Description** — Custom problem description field
- **🔄 Status Management** — Pending → Confirmed → In Progress → Completed → Cancelled
- **💬 Reviews & Ratings** — Post-completion 1-5 star ratings + comments

### Technician Features
- **📊 Technician Dashboard** — View assigned jobs, toggle availability, update GPS location
- **⭐ Ratings & Reviews** — Aggregate ratings from completed jobs
- **✅ Verification System** — Admin approves/rejects technician profiles
- **🗺️ Live Location** — Real-time GPS coordinate updates

### Payment Integration
- **💳 Razorpay Checkout** — Secure UPI, Card, Netbanking, Wallet payments (test mode ready)
- **📝 Order Management** — Create, verify, and track Razorpay orders
- **🔐 Signature Verification** — HMAC-SHA256 verification for payment security
- **💰 Refund Support** — Initiate refunds for paid bookings
- **✅ Payment Status Tracking** — Pending → Paid → Refunded

### Admin Panel
- **📊 Dashboard Stats** — Total users, technicians, bookings, revenue, completion rate
- **📋 Booking Management** — View all bookings, filter by status, manually assign technicians
- **👨‍🔧 Technician Verification** — Approve/reject technician registrations with reason
- **👤 User Management** — View all users and technical details
- **📝 Admin Logs** — Track all admin actions (assignments, verifications, status changes)
- **🔔 Notifications** — Send automated emails + in-app notifications

### Notifications & Emails
- **📧 Booking Confirmation** — Auto-sends to customer on booking creation
- **📧 Technician Assignment** — Customer notified when tech is assigned
- **📧 Job Completion** — Confirmation + review request sent after job completion
- **📧 Payment Confirmation** — Receipt sent after successful payment
- **📧 Tech Verification** — Approval/rejection emails to technicians
- **🔔 In-App Notifications** — Booking updates, payment status, verification results

### UI/UX
- **🎨 Dark Theme** — Modern dark mode with orange accents
- **📱 Responsive Design** — Works on mobile, tablet, desktop
- **♿ Role-Based Navigation** — Navbar updates based on user role (user/tech/admin)
- **⚡ Real-Time Feedback** — Loading states, error messages, success confirmations

---

## Environment Variables (.env) Reference

```env
# Server Config
PORT=5001                                          # Backend port

# Database
DB_HOST=localhost                                  # MySQL host
DB_USER=root                                       # MySQL user
DB_PASSWORD=password                               # MySQL password
DB_NAME=fixpro                                     # Database name

# JWT Security
JWT_SECRET=fixpro_super_secret_jwt_key             # Change in production!
JWT_EXPIRES_IN=7d                                  # Token expiry

# Razorpay (Test Keys from https://razorpay.com)
RAZORPAY_KEY_ID=rzp_test_SacMo9NVgyYmST          # Your test key ID
RAZORPAY_KEY_SECRET=lAWTZMYPXTycsHWv3MLkVv27     # Your test key secret

# Email (Gmail with App Password)
EMAIL_USER=your_email@gmail.com                    # Sender email
EMAIL_PASS=your_app_password_here                  # Gmail App Password (NOT your password)
```

---

## Default Test Credentials

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@fixpro.com | admin123 |
| User (create your own) | - | - |
| Technician (create your own) | - | - |

---

## Feature Workflow Examples

### User Booking Flow
1. **Register** as User → Login
2. **Dashboard** → Click "Book Service"
3. **5-Step Flow**: Select service → Pick date/time → Enter address → Select technician → Review & Confirm
4. **Payment**: Click "Pay Now" on booking card → Razorpay popup → Enter test card details
5. **Confirmation**: Get email + in-app notification when technician is assigned

### Technician Workflow
1. **Register** as Technician with skills + location
2. **Await** admin verification (admin approves in Admin Panel)
3. **Job Assignment**: Dashboard shows assigned jobs
4. **Update Status**: Mark job in progress → completed
5. **Ratings**: Receive customer reviews after job completion

### Admin Workflow
1. **Login** as admin@fixpro.com
2. **Dashboard**: View all stats, recent bookings, pending technicians
3. **Tech Verification**: Approve new technician registrations
4. **Booking Management**: View all bookings, manually assign technicians if needed
5. **Logs**: Review all admin actions performed

---

## How to Test Payment (Razorpay Test Mode)

1. **Setup**: Add test Razorpay keys to `.env` (already included)
2. **Create Booking**: Complete a booking via the UI
3. **Initiate Payment**: Click "Pay Now" on booking
4. **Razorpay Popup**: Opens with test amount
5. **Test Card**:
   - Card Number: `4111 1111 1111 1111`
   - Expiry: Any future date (e.g., 12/25)
   - CVV: Any 3 digits
6. **Verify**: After payment, booking status changes to "paid" + email confirmation sent
7. **Refund Test**: Admin can initiate refunds from booking details

---

## Tech Stack

| Layer | Technology | Details |
|-------|-----------|---------|
| **Frontend** | React 18, React Router v6, Axios | SPA with JWT auth |
| **Backend** | Node.js, Express 4 | RESTful API |
| **Database** | MySQL 8 | Connection pool with mysql2 |
| **Authentication** | JWT + bcryptjs | Secure password hashing |
| **Payments** | Razorpay | Payment gateway with signature verification |
| **Email** | Nodemailer + Gmail SMTP | Transactional emails |
| **Geocoding** | OpenStreetMap Nominatim | Free reverse geolocation |
| **Hosting** | Any (built for deploy) | Tested on localhost |
| **Styling** | Custom CSS | Dark theme with responsive design |

---

## Future Enhancements

- [ ] Real-time notifications (Socket.io)
- [ ] SMS alerts (Twilio / MSG91)
- [ ] Technician photo upload (Cloudinary)
- [ ] Advanced filters (price range, rating, availability)
- [ ] Booking cancellation refund policies
- [ ] Technician earnings dashboard
- [ ] Push notifications (Firebase)
- [ ] Video call integration (Jitsi/Twilio)
- [ ] Analytics dashboard for admin
- [ ] Multi-language support

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| MySQL connection failed | Check DB_USER, DB_PASSWORD, DB_NAME in .env |
| Admin panel inaccessible | Run phase1_schema.sql to seed admin user |
| Payment popup not opening | Check Razorpay keys in .env, verify internet connection |
| Emails not sending | Enable Gmail App Passwords, check EMAIL_USER and EMAIL_PASS |
| Technicians not found | Admin must approve technicians in Admin Panel first |
| Port already in use | Change PORT in .env or kill process on current port |

---

## License

ISC — Feel free to use for learning, development, and deployment.

---

## Support & Questions

For issues or questions about specific features, check the route files in `backend/routes/` or page components in `frontend/src/pages/`.
