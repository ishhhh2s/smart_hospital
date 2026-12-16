import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { errMsg } from '../../api/client';
import { todayStr } from '../../utils/format';
import { ErrorAlert, PageHeader } from '../../components/ui';

const EMPTY = { name: '', email: '', phone: '', date_of_birth: '', gender: '', address: '' };

export default function RegisterPatient() {
  const navigate = useNavigate();
  const [f, setF] = useState(EMPTY);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { data } = await api.post('/patients', f);
      setDone({ ...data, patient: { patient_id: data.patient_id, name: f.name, email: f.email, phone: f.phone } });
    } catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  };

  if (done) {
    return (
      <div className="card-soft mx-auto p-4 text-center" style={{ maxWidth: 520 }}>
        <span className="confirm-check mb-3"><i className="bi bi-person-check" /></span>
        <h1 className="h4 fw-bold">Patient registered</h1>
        <p className="text-muted-sh">{done.patient.name} can now log in and book online.</p>
        <div className="border rounded-3 p-3 text-start mb-3">
          <div className="small text-muted-sh">Login email</div><div className="fw-600 mb-2">{done.patient.email}</div>
          <div className="small text-muted-sh">Temporary password (shown only once)</div><div className="fw-bold fs-5 font-monospace">{done.temp_password}</div>
        </div>
        <div className="d-flex gap-2 justify-content-center flex-wrap">
          <button className="btn btn-primary" onClick={() => navigate('/receptionist/book', { state: { patient: done.patient } })}>Book appointment</button>
          <button className="btn btn-outline-secondary" onClick={() => { setDone(null); setF(EMPTY); }}>Register another</button>
          <Link to="/receptionist" className="btn btn-outline-secondary">Dashboard</Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <PageHeader title="Register Patient" subtitle="Create an account for a walk-in patient" />
      <form className="card-soft p-3 p-md-4" style={{ maxWidth: 760 }} onSubmit={submit}>
        <ErrorAlert error={error} />
        <div className="row g-3">
          <div className="col-md-6"><label className="form-label">Full name *</label><input className="form-control" value={f.name} onChange={set('name')} required /></div>
          <div className="col-md-6"><label className="form-label">Phone *</label><input className="form-control" value={f.phone} onChange={set('phone')} required inputMode="tel" /></div>
          <div className="col-md-6"><label className="form-label">Email *</label><input type="email" className="form-control" value={f.email} onChange={set('email')} required /></div>
          <div className="col-md-3"><label className="form-label">Date of birth</label><input type="date" max={todayStr()} className="form-control" value={f.date_of_birth} onChange={set('date_of_birth')} /></div>
          <div className="col-md-3"><label className="form-label">Gender</label>
            <select className="form-select" value={f.gender} onChange={set('gender')}><option value="">—</option><option>Male</option><option>Female</option><option>Other</option></select></div>
          <div className="col-12"><label className="form-label">Address</label><input className="form-control" value={f.address} onChange={set('address')} /></div>
        </div>
        <div className="small text-muted-sh mt-3"><i className="bi bi-key me-1" />A temporary password is generated automatically; give it to the patient.</div>
        <button className="btn btn-primary mt-3" disabled={busy}>{busy && <span className="spinner-border spinner-border-sm me-2" />}Register patient</button>
      </form>
    </>
  );
}
