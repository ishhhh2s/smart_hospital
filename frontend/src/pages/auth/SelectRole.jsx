import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { HOME, useAuth } from '../../context/AuthContext';
import { errMsg } from '../../api/client';
import { Brand } from '../../components/ui';

const ROLES = [
  { key: 'patient', label: 'Patient', desc: 'Book appointments and manage your visits', icon: 'bi-person-fill', color: '#1a73e8' },
  { key: 'doctor', label: 'Doctor', desc: 'Manage schedule, patients and consultations', icon: 'bi-heart-pulse-fill', color: '#1e9e57' },
  { key: 'receptionist', label: 'Receptionist', desc: 'Manage appointments, queue and registrations', icon: 'bi-headset', color: '#7c4dff' },
  { key: 'admin', label: 'Admin', desc: 'Manage users, departments and system settings', icon: 'bi-shield-fill-check', color: '#f28c1a' },
];

export default function SelectRole() {
  const { user, selectRole, logout } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  if (!user) return <Navigate to="/login" replace />;
  if (user.roleConfirmed) return <Navigate to={HOME[user.role]} replace />;

  const choose = async (role) => {
    setError('');
    setBusy(role);
    try {
      const u = await selectRole(role);
      navigate(HOME[u.role], { replace: true });
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="auth-wrap">
      <div className="bg-white rounded-4 shadow p-4 p-md-5" style={{ maxWidth: 780, width: '100%' }}>
        <div className="text-primary mb-3 text-center"><Brand light={false} /></div>
        <h1 className="h3 fw-bold text-center mb-1">Select Your Role</h1>
        <p className="text-muted-sh text-center mb-4">Choose the role that best describes you. Signed in as <strong>{user.name}</strong>.</p>
        {error && <div className="alert alert-danger py-2">{error}</div>}
        <div className="row g-3">
          {ROLES.map((r) => {
            const allowed = r.key === user.role;
            return (
              <div className="col-sm-6" key={r.key}>
                <div className={`role-card ${allowed ? 'enabled' : 'disabled'}`}>
                  <span className="role-icon" style={{ background: r.color }}><i className={`bi ${r.icon}`} /></span>
                  <h2 className="h5 fw-bold">{r.label}</h2>
                  <p className="small text-muted-sh mb-3" style={{ minHeight: 40 }}>{r.desc}</p>
                  <button className="btn fw-bold text-white w-100" style={{ background: r.color }} disabled={!allowed || !!busy} onClick={() => choose(r.key)}>
                    {busy === r.key && <span className="spinner-border spinner-border-sm me-2" />}
                    {allowed ? 'SELECT' : 'NOT AVAILABLE'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        <div className="text-center mt-4">
          <button className="btn btn-link text-decoration-none" onClick={() => { logout(); navigate('/login'); }}>
            <i className="bi bi-arrow-left me-1" />Login with a different account
          </button>
        </div>
      </div>
    </div>
  );
}
