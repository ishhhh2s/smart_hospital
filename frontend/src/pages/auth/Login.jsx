import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { HOME, useAuth } from '../../context/AuthContext';
import { errMsg } from '../../api/client';
import AuthShell from './AuthShell';

const DEMO = [
  { label: 'Patient', email: 'ramesh@example.com' },
  { label: 'Doctor', email: 'arun.kumar@smarthospital.com' },
  { label: 'Receptionist', email: 'reception@smarthospital.com' },
  { label: 'Admin', email: 'admin@smarthospital.com' },
];

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ email: '', password: '', remember: true });
  const [show, setShow] = useState(false);
  const [error, setError] = useState(params.get('expired') ? 'Your session expired. Please log in again.' : '');
  const [busy, setBusy] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);

  // already logged in? go on
  if (user) return <Navigate to={user.roleConfirmed ? HOME[user.role] : '/select-role'} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(form.email, form.password, form.remember);
      navigate('/select-role');
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Welcome Back!" subtitle="Login to continue">
      {error && <div className="alert alert-danger py-2">{error}</div>}
      <form onSubmit={submit} noValidate>
        <div className="input-group mb-3">
          <span className="input-group-text bg-white"><i className="bi bi-envelope" /></span>
          <input type="email" className="form-control form-control-lg" placeholder="Enter your email" autoComplete="username"
            value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
        </div>
        <div className="input-group mb-3">
          <span className="input-group-text bg-white"><i className="bi bi-lock" /></span>
          <input type={show ? 'text' : 'password'} className="form-control form-control-lg" placeholder="Enter your password" autoComplete="current-password"
            value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
          <button type="button" className="btn btn-outline-secondary" onClick={() => setShow(!show)} aria-label="Show password">
            <i className={`bi ${show ? 'bi-eye-slash' : 'bi-eye'}`} />
          </button>
        </div>
        <div className="d-flex justify-content-between align-items-center mb-3">
          <div className="form-check">
            <input className="form-check-input" type="checkbox" id="remember" checked={form.remember} onChange={(e) => setForm({ ...form, remember: e.target.checked })} />
            <label className="form-check-label" htmlFor="remember">Remember me</label>
          </div>
          <Link to="/forgot-password" className="text-decoration-none">Forgot Password?</Link>
        </div>
        <button className="btn btn-primary btn-lg w-100 fw-bold" disabled={busy || !form.email || !form.password}>
          {busy && <span className="spinner-border spinner-border-sm me-2" />}LOGIN
        </button>
      </form>
      <p className="text-center mt-3 mb-2">New user? <Link to="/register" className="fw-600 text-decoration-none">Register here</Link></p>

      <div className="mt-3 border-top pt-3">
        <button className="btn btn-link btn-sm p-0 text-decoration-none" onClick={() => setDemoOpen(!demoOpen)}>
          <i className={`bi ${demoOpen ? 'bi-chevron-down' : 'bi-chevron-right'} me-1`} />Demo accounts
        </button>
        {demoOpen && (
          <div className="mt-2 small">
            <div className="text-muted-sh mb-2">Password for all demo accounts: <code>Password@123</code></div>
            <div className="d-flex flex-wrap gap-2">
              {DEMO.map((d) => (
                <button key={d.label} type="button" className="btn btn-sm btn-outline-primary" onClick={() => setForm({ ...form, email: d.email, password: 'Password@123' })}>
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </AuthShell>
  );
}
