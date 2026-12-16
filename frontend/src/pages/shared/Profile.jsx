import { useEffect, useState } from 'react';
import api, { errMsg } from '../../api/client';
import useFetch from '../../utils/useFetch';
import { useToast } from '../../context/ToastContext';
import { todayStr } from '../../utils/format';
import { Avatar, ErrorAlert, Loader, PageHeader } from '../../components/ui';

export default function Profile() {
  const toast = useToast();
  const { data, loading, error, reload } = useFetch('/auth/me');
  const [f, setF] = useState(null);
  const [pw, setPw] = useState({ current_password: '', new_password: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);

  useEffect(() => { if (data) setF({ ...data, date_of_birth: data.date_of_birth || '', gender: data.gender || '', address: data.address || '', phone: data.phone || '', qualification: data.qualification || '', bio: data.bio || '' }); }, [data]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.put('/auth/profile', f);
      toast.success('Profile updated');
      reload();
    } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };

  const changePw = async (e) => {
    e.preventDefault();
    if (pw.new_password !== pw.confirm) return toast.error('New passwords do not match');
    setPwBusy(true);
    try {
      await api.put('/auth/password', { current_password: pw.current_password, new_password: pw.new_password });
      toast.success('Password changed');
      setPw({ current_password: '', new_password: '', confirm: '' });
    } catch (err) { toast.error(errMsg(err)); } finally { setPwBusy(false); }
  };

  if (loading || !f) return <Loader />;
  return (
    <>
      <PageHeader title="Profile" subtitle="Manage your personal details and password" />
      <ErrorAlert error={error} />
      <div className="row g-3">
        <div className="col-lg-7">
          <form className="card-soft p-3 p-md-4" onSubmit={save}>
            <div className="d-flex align-items-center gap-3 mb-4">
              <Avatar name={f.name} size={64} />
              <div><div className="fs-5 fw-bold">{f.name}</div><div className="text-muted-sh text-capitalize">{f.role}{f.specialization ? ` · ${f.specialization}` : ''}</div></div>
            </div>
            <div className="row g-3">
              <div className="col-md-6"><label className="form-label">Full name</label><input className="form-control" value={f.name} onChange={set('name')} required /></div>
              <div className="col-md-6"><label className="form-label">Email</label><input className="form-control" value={f.email} disabled /></div>
              <div className="col-md-6"><label className="form-label">Phone</label><input className="form-control" value={f.phone} onChange={set('phone')} /></div>
              {f.role === 'patient' && (
                <>
                  <div className="col-md-3"><label className="form-label">Date of birth</label><input type="date" max={todayStr()} className="form-control" value={f.date_of_birth} onChange={set('date_of_birth')} /></div>
                  <div className="col-md-3"><label className="form-label">Gender</label>
                    <select className="form-select" value={f.gender} onChange={set('gender')}><option value="">—</option><option>Male</option><option>Female</option><option>Other</option></select></div>
                  <div className="col-12"><label className="form-label">Address</label><input className="form-control" value={f.address} onChange={set('address')} /></div>
                </>
              )}
              {f.role === 'doctor' && (
                <>
                  <div className="col-md-6"><label className="form-label">Department</label><input className="form-control" value={f.department_name} disabled /></div>
                  <div className="col-md-8"><label className="form-label">Qualification</label><input className="form-control" value={f.qualification} onChange={set('qualification')} /></div>
                  <div className="col-md-4"><label className="form-label">Experience (years)</label><input type="number" min="0" className="form-control" value={f.experience_years} onChange={set('experience_years')} /></div>
                  <div className="col-12"><label className="form-label">About</label><textarea rows={3} className="form-control" value={f.bio} onChange={set('bio')} /></div>
                </>
              )}
            </div>
            <button className="btn btn-primary mt-4" disabled={busy}>{busy && <span className="spinner-border spinner-border-sm me-2" />}Save changes</button>
          </form>
        </div>
        <div className="col-lg-5">
          <form className="card-soft p-3 p-md-4" onSubmit={changePw}>
            <h2 className="card-title mb-3">Change password</h2>
            <div className="mb-3"><label className="form-label">Current password</label><input type="password" className="form-control" value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} required autoComplete="current-password" /></div>
            <div className="mb-3"><label className="form-label">New password</label><input type="password" className="form-control" value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} required minLength={8} autoComplete="new-password" /></div>
            <div className="mb-3"><label className="form-label">Confirm new password</label><input type="password" className="form-control" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} required autoComplete="new-password" /></div>
            <button className="btn btn-outline-primary" disabled={pwBusy}>{pwBusy && <span className="spinner-border spinner-border-sm me-2" />}Update password</button>
          </form>
        </div>
      </div>
    </>
  );
}
