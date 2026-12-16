import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { errMsg } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { todayStr } from '../../utils/format';
import AuthShell from './AuthShell';

export default function Register() {
  const navigate = useNavigate();
  const toast = useToast();
  const [f, setF] = useState({ name: '', email: '', phone: '', date_of_birth: '', gender: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (f.password.length < 8) return setError('Password must be at least 8 characters');
    if (f.password !== f.confirm) return setError('Passwords do not match');
    setBusy(true);
    try {
      const { confirm, ...body } = f;
      await api.post('/auth/register', body);
      toast.success('Registration successful! Please log in.');
      navigate('/login');
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Create your account" subtitle="Register as a patient to book appointments online" wide>
      {error && <div className="alert alert-danger py-2">{error}</div>}
      <form onSubmit={submit}>
        <div className="row g-3">
          <div className="col-12">
            <label className="form-label" htmlFor="reg-name">Full name *</label>
            <input id="reg-name" className="form-control" value={f.name} onChange={set('name')} required minLength={2} />
          </div>
          <div className="col-md-6">
            <label className="form-label" htmlFor="reg-email">Email *</label>
            <input id="reg-email" type="email" className="form-control" value={f.email} onChange={set('email')} required />
          </div>
          <div className="col-md-6">
            <label className="form-label" htmlFor="reg-phone">Phone</label>
            <input id="reg-phone" className="form-control" value={f.phone} onChange={set('phone')} inputMode="tel" placeholder="10-digit mobile number" />
          </div>
          <div className="col-md-6">
            <label className="form-label" htmlFor="reg-dob">Date of birth</label>
            <input id="reg-dob" type="date" className="form-control" max={todayStr()} value={f.date_of_birth} onChange={set('date_of_birth')} />
          </div>
          <div className="col-md-6">
            <label className="form-label" htmlFor="reg-gender">Gender</label>
            <select id="reg-gender" className="form-select" value={f.gender} onChange={set('gender')}>
              <option value="">Select</option><option>Male</option><option>Female</option><option>Other</option>
            </select>
          </div>
          <div className="col-md-6">
            <label className="form-label" htmlFor="reg-password">Password *</label>
            <input id="reg-password" type="password" className="form-control" value={f.password} onChange={set('password')} required autoComplete="new-password" />
            <div className="form-text">At least 8 characters</div>
          </div>
          <div className="col-md-6">
            <label className="form-label" htmlFor="reg-confirm">Confirm password *</label>
            <input id="reg-confirm" type="password" className="form-control" value={f.confirm} onChange={set('confirm')} required autoComplete="new-password" />
          </div>
        </div>
        <button className="btn btn-primary btn-lg w-100 fw-bold mt-4" disabled={busy}>
          {busy && <span className="spinner-border spinner-border-sm me-2" />}REGISTER
        </button>
      </form>
      <p className="text-center mt-3 mb-0">Already have an account? <Link to="/login" className="fw-600 text-decoration-none">Login</Link></p>
    </AuthShell>
  );
}
