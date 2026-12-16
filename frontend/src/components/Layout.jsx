import { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api/client';
import { Avatar, Brand } from './ui';

const NAV = {
  patient: [
    { to: '/patient', icon: 'bi-house-door-fill', label: 'Dashboard', end: true },
    { to: '/patient/doctors', icon: 'bi-search-heart', label: 'Find Doctors' },
    { to: '/patient/book', icon: 'bi-calendar-plus', label: 'Book Appointment' },
    { to: '/patient/appointments', icon: 'bi-calendar-check', label: 'My Appointments' },
    { to: '/patient/queue', icon: 'bi-people-fill', label: 'Queue Status' },
    { to: '/patient/records', icon: 'bi-file-earmark-medical', label: 'Medical Records' },
    { to: '/patient/profile', icon: 'bi-person-circle', label: 'Profile' },
    { to: '/patient/notifications', icon: 'bi-bell-fill', label: 'Notifications', badge: true },
  ],
  doctor: [
    { to: '/doctor', icon: 'bi-house-door-fill', label: 'Dashboard', end: true },
    { to: '/doctor/queue', icon: 'bi-people-fill', label: 'Manage Queue' },
    { to: '/doctor/consult', icon: 'bi-clipboard2-pulse', label: 'Consult Patient' },
    { to: '/doctor/appointments', icon: 'bi-calendar-check', label: 'Appointments' },
    { to: '/doctor/schedule', icon: 'bi-calendar-week', label: 'My Schedule' },
    { to: '/doctor/records', icon: 'bi-file-earmark-medical', label: 'Medical Records' },
    { to: '/doctor/profile', icon: 'bi-person-circle', label: 'Profile' },
  ],
  receptionist: [
    { to: '/receptionist', icon: 'bi-house-door-fill', label: 'Dashboard', end: true },
    { to: '/receptionist/register', icon: 'bi-person-plus-fill', label: 'Register Patient' },
    { to: '/receptionist/book', icon: 'bi-calendar-plus', label: 'Book Appointment' },
    { to: '/receptionist/appointments', icon: 'bi-calendar-check', label: 'Appointments' },
    { to: '/receptionist/queue', icon: 'bi-people-fill', label: 'Manage Queue' },
    { to: '/receptionist/reports', icon: 'bi-bar-chart-line-fill', label: 'Reports' },
    { to: '/receptionist/profile', icon: 'bi-person-circle', label: 'Profile' },
  ],
  admin: [
    { to: '/admin', icon: 'bi-speedometer2', label: 'Dashboard', end: true },
    { to: '/admin/users', icon: 'bi-people', label: 'Manage Users' },
    { to: '/admin/departments', icon: 'bi-hospital', label: 'Departments' },
    { to: '/admin/reports', icon: 'bi-bar-chart-line-fill', label: 'Reports & Analytics' },
    { to: '/admin/settings', icon: 'bi-gear-fill', label: 'System Settings' },
    { to: '/admin/profile', icon: 'bi-person-circle', label: 'Profile' },
  ],
};

const ROLE_LABEL = { patient: 'Patient', doctor: 'Doctor', receptionist: 'Receptionist', admin: 'Administrator' };

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);

  const refreshUnread = useCallback(async () => {
    if (user.role !== 'patient') return;
    try {
      const { data } = await api.get('/notifications/unread-count');
      setUnread(data.count);
    } catch { /* ignore – badge is optional */ }
  }, [user.role]);

  useEffect(() => {
    refreshUnread();
    const t = setInterval(refreshUnread, 20000);
    return () => clearInterval(t);
  }, [refreshUnread]);

  useEffect(() => { setOpen(false); }, [location.pathname]);

  const items = NAV[user.role] || [];
  const firstName = user.name.replace(/^Dr\.?\s+/i, '').split(' ')[0];

  return (
    <>
      <aside className={`sh-sidebar ${open ? 'open' : ''}`}>
        <div className="sh-brand"><Brand /></div>
        <nav className="sh-nav">
          {items.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end}>
              <i className={`bi ${n.icon}`} />
              {n.label}
              {n.badge && unread > 0 && <span className="badge rounded-pill text-bg-danger">{unread}</span>}
            </NavLink>
          ))}
          <div className="sh-nav-divider" />
          <button className="sh-link" onClick={() => { logout(); navigate('/login'); }}>
            <i className="bi bi-box-arrow-right" /> Logout
          </button>
        </nav>
      </aside>
      <div className={`sh-overlay ${open ? 'open' : ''}`} onClick={() => setOpen(false)} />

      <div className="sh-main">
        <header className="sh-topbar">
          <button className="btn btn-light d-lg-none" onClick={() => setOpen(true)} aria-label="Open menu"><i className="bi bi-list fs-5" /></button>
          <div className="ms-auto d-flex align-items-center gap-3">
            {user.role === 'patient' && (
              <button className="btn btn-light position-relative" onClick={() => navigate('/patient/notifications')} aria-label="Notifications">
                <i className="bi bi-bell" />
                {unread > 0 && <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger">{unread}</span>}
              </button>
            )}
            <div className="d-flex align-items-center gap-2">
              <div className="text-end lh-sm d-none d-sm-block">
                <div className="fw-600">Hi, {firstName}</div>
                <small className="text-muted-sh">{ROLE_LABEL[user.role]}</small>
              </div>
              <Avatar name={user.name} size={38} />
            </div>
          </div>
        </header>
        <main className="sh-content">
          <Outlet context={{ refreshUnread }} />
        </main>
      </div>
    </>
  );
}
