import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import BookingPage from './pages/BookingPage';
import UserDashboard from './pages/UserDashboard';
import TechDashboard from './pages/TechDashboard';
import AdminPanel from './pages/AdminPanel';
import PaymentPage from './pages/PaymentPage';
import ReviewPage from './pages/ReviewPage';
import FAQ from './pages/FAQ';
import './index.css';

const PrivateRoute = ({ children, role }) => {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" />;
  if (role && user.role !== role) return <Navigate to="/" />;
  return children;
};

// Admin has its own layout (no Navbar)
const AdminRoute = ({ children }) => {
  const { user } = useAuth();
  if (!user || user.role !== 'admin') return <Navigate to="/login" />;
  return children;
};

function AppRoutes() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  return (
    <>
      {!isAdmin && <Navbar />}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/book" element={<BookingPage />} />
        <Route path="/faq" element={<FAQ />} />
        <Route path="/pay/:bookingId" element={
          <PrivateRoute role="user"><PaymentPage /></PrivateRoute>
        } />
        <Route path="/review/:id" element={
          <PrivateRoute role="user"><ReviewPage /></PrivateRoute>
        } />
        <Route path="/dashboard" element={
          <PrivateRoute role="user"><UserDashboard /></PrivateRoute>
        } />
        <Route path="/tech-dashboard" element={
          <PrivateRoute role="technician"><TechDashboard /></PrivateRoute>
        } />
        <Route path="/admin" element={
          <AdminRoute><AdminPanel /></AdminRoute>
        } />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
