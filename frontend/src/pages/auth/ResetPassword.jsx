import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api, { errMsg } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import AuthShell from './AuthShell';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) return setError('Password must be at least 8 characters');
    if (password !== confirm) return setError('Passwords do not match');
    setBusy(true);
    try {
      await api.post('/auth/reset-password', { token: params.get('token'), password });
      toast.success('Password reset. Please log in.');
      navigate('/login');
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Reset password" subtitle="Choose a new password for your account">
      {!params.get('token') && <div className="alert alert-warning">This reset link is incomplete. Please request a new one.</div>}
      {error && <div className="alert alert-danger py-2">{error}</div>}
      <form onSubmit={submit}>
        <div className="mb-3"><label className="form-label">New password</label>
          <input type="password" className="form-control form-control-lg" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="new-password" /></div>
        <div className="mb-3"><label className="form-label">Confirm password</label>
          <input type="password" className="form-control form-control-lg" value={confirm} onChange={(e) => setConfirm(e.target.value)} required autoComplete="new-password" /></div>
        <button className="btn btn-primary btn-lg w-100 fw-bold" disabled={busy || !params.get('token')}>
          {busy && <span className="spinner-border spinner-border-sm me-2" />}RESET PASSWORD
        </button>
      </form>
      <p className="text-center mt-3 mb-0"><Link to="/login" className="text-decoration-none">Back to login</Link></p>
    </AuthShell>
  );
}
