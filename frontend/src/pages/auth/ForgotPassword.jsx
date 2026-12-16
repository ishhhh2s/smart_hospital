import { useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../../api/client';
import AuthShell from './AuthShell';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email });
      setResult(data);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Forgot password?" subtitle="Enter your registered email and we will send you a reset link">
      {error && <div className="alert alert-danger py-2">{error}</div>}
      {result ? (
        <div className="alert alert-success">
          <i className="bi bi-check-circle me-2" />{result.message}
          {result.dev_reset_link && (
            <div className="mt-2 small">
              <strong>Development mode (no SMTP configured):</strong>{' '}
              <a href={result.dev_reset_link}>Open reset link</a>
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={submit}>
          <div className="input-group mb-3">
            <span className="input-group-text bg-white"><i className="bi bi-envelope" /></span>
            <input type="email" className="form-control form-control-lg" placeholder="Enter your email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <button className="btn btn-primary btn-lg w-100 fw-bold" disabled={busy || !email}>
            {busy && <span className="spinner-border spinner-border-sm me-2" />}SEND RESET LINK
          </button>
        </form>
      )}
      <p className="text-center mt-3 mb-0"><Link to="/login" className="text-decoration-none"><i className="bi bi-arrow-left me-1" />Back to login</Link></p>
    </AuthShell>
  );
}
