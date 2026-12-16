import { useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../../api/client';
import useFetch from '../../utils/useFetch';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { Avatar, ConfirmModal, EmptyState, ErrorAlert, Loader, Modal, PageHeader, StatusBadge } from '../../components/ui';

const BLANK = { name: '', email: '', phone: '', role: 'doctor', password: '', department_id: '', specialization: '', qualification: '', experience_years: 0, bio: '' };

export default function Users() {
  const toast = useToast();
  const { user: me } = useAuth();
  const [role, setRole] = useState('');
  const [q, setQ] = useState('');
  const users = useFetch('/admin/users', { role: role || undefined, q: q || undefined });
  const depts = useFetch('/departments');
  const [form, setForm] = useState(null);      // create / edit modal
  const [toggle, setToggle] = useState(null);  // activate / deactivate confirm
  const [temp, setTemp] = useState(null);      // temporary password result
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = async () => {
    setBusy(true);
    try {
      if (form.user_id) await api.put(`/admin/users/${form.user_id}`, form); else await api.post('/admin/users', form);
      toast.success(form.user_id ? 'User updated' : 'User created');
      setForm(null);
      users.reload();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  const doToggle = async () => {
    setBusy(true);
    try { await api.patch(`/admin/users/${toggle.user_id}/status`, { is_active: !toggle.is_active }); toast.success(toggle.is_active ? 'User deactivated' : 'User activated'); setToggle(null); users.reload(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  const resetPw = async (u) => {
    try { const { data } = await api.post(`/admin/users/${u.user_id}/reset-password`); setTemp({ name: u.name, email: u.email, password: data.temp_password }); }
    catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <>
      <PageHeader title="Manage Users" subtitle="Patients, doctors and hospital staff">
        <button className="btn btn-primary" onClick={() => setForm({ ...BLANK })}><i className="bi bi-person-plus me-2" />Add user</button>
      </PageHeader>

      <div className="card-soft">
        <div className="p-3 border-bottom row g-2 m-0">
          <div className="col-md-4"><input className="form-control" placeholder="Search name, email or phone…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="col-md-3">
            <select className="form-select" value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="">All roles</option><option value="patient">Patients</option><option value="doctor">Doctors</option><option value="receptionist">Receptionists</option><option value="admin">Admins</option>
            </select>
          </div>
        </div>
        <ErrorAlert error={users.error} onRetry={users.reload} />
        {users.loading && !users.data ? <Loader /> : !users.data?.length ? <EmptyState icon="bi-people" title="No users found" /> : (
          <div className="table-responsive">
            <table className="table align-middle mb-0">
              <thead><tr><th>User</th><th>Role</th><th>Details</th><th>Status</th><th className="text-end">Actions</th></tr></thead>
              <tbody>
                {users.data.map((u) => (
                  <tr key={u.user_id}>
                    <td><div className="d-flex align-items-center gap-2"><Avatar name={u.name} size={36} /><div><div className="fw-600">{u.name}</div><div className="small text-muted-sh">{u.email}</div></div></div></td>
                    <td className="text-capitalize">{u.role}</td>
                    <td className="small">{u.role === 'doctor' ? `${u.specialization} · ${u.department_name}` : u.phone || '—'}</td>
                    <td><StatusBadge status={u.is_active ? 'active' : 'inactive'} /></td>
                    <td className="text-end text-nowrap">
                      {u.role === 'doctor' && <Link to={`/admin/doctors/${u.doctor_id}/schedule`} className="btn btn-sm btn-outline-secondary me-1" title="Schedule"><i className="bi bi-calendar-week" /></Link>}
                      <button className="btn btn-sm btn-outline-primary me-1" onClick={() => setForm({ ...u, password: '' })} title="Edit"><i className="bi bi-pencil" /></button>
                      <button className="btn btn-sm btn-outline-secondary me-1" onClick={() => resetPw(u)} title="Reset password"><i className="bi bi-key" /></button>
                      <button className={`btn btn-sm ${u.is_active ? 'btn-outline-danger' : 'btn-outline-success'}`} disabled={u.user_id === me.id} onClick={() => setToggle(u)} title={u.is_active ? 'Deactivate' : 'Activate'}>
                        <i className={`bi ${u.is_active ? 'bi-person-slash' : 'bi-person-check'}`} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {form && (
        <Modal title={form.user_id ? 'Edit user' : 'Add user'} size="lg" onClose={() => setForm(null)}
          footer={<><button className="btn btn-outline-secondary" onClick={() => setForm(null)}>Cancel</button><button className="btn btn-primary" onClick={save} disabled={busy}>{busy && <span className="spinner-border spinner-border-sm me-2" />}Save</button></>}>
          <div className="row g-3">
            <div className="col-md-6"><label className="form-label">Full name *</label><input className="form-control" value={form.name} onChange={set('name')} /></div>
            <div className="col-md-6"><label className="form-label">Email *</label><input type="email" className="form-control" value={form.email} onChange={set('email')} /></div>
            <div className="col-md-6"><label className="form-label">Phone</label><input className="form-control" value={form.phone || ''} onChange={set('phone')} /></div>
            {!form.user_id && (
              <>
                <div className="col-md-3"><label className="form-label">Role *</label>
                  <select className="form-select" value={form.role} onChange={set('role')}><option value="doctor">Doctor</option><option value="receptionist">Receptionist</option><option value="admin">Admin</option><option value="patient">Patient</option></select></div>
                <div className="col-md-3"><label className="form-label">Password *</label><input type="password" className="form-control" value={form.password} onChange={set('password')} autoComplete="new-password" /></div>
              </>
            )}
            {form.role === 'doctor' && (
              <>
                <div className="col-md-6"><label className="form-label">Department *</label>
                  <select className="form-select" value={form.department_id || ''} onChange={set('department_id')}><option value="">Select…</option>{(depts.data || []).map((d) => <option key={d.department_id} value={d.department_id}>{d.icon} {d.department_name}</option>)}</select></div>
                <div className="col-md-6"><label className="form-label">Specialization *</label><input className="form-control" value={form.specialization || ''} onChange={set('specialization')} placeholder="e.g. Cardiologist" /></div>
                <div className="col-md-8"><label className="form-label">Qualification</label><input className="form-control" value={form.qualification || ''} onChange={set('qualification')} /></div>
                <div className="col-md-4"><label className="form-label">Experience (years)</label><input type="number" min="0" className="form-control" value={form.experience_years || 0} onChange={set('experience_years')} /></div>
                <div className="col-12"><label className="form-label">About</label><textarea rows={2} className="form-control" value={form.bio || ''} onChange={set('bio')} /></div>
              </>
            )}
          </div>
        </Modal>
      )}

      {toggle && <ConfirmModal danger={toggle.is_active} busy={busy} title={toggle.is_active ? 'Deactivate user?' : 'Activate user?'} confirmText={toggle.is_active ? 'Deactivate' : 'Activate'}
        message={toggle.is_active ? `${toggle.name} will no longer be able to log in${toggle.role === 'doctor' ? ' and will not appear in doctor search' : ''}.` : `${toggle.name} will be able to log in again.`} onConfirm={doToggle} onClose={() => setToggle(null)} />}

      {temp && (
        <Modal title="Temporary password" onClose={() => setTemp(null)} footer={<button className="btn btn-primary" onClick={() => setTemp(null)}>Done</button>}>
          <p>New password for <strong>{temp.name}</strong> ({temp.email}). It is shown only once – share it securely.</p>
          <div className="fw-bold fs-4 font-monospace text-center border rounded-3 p-3">{temp.password}</div>
        </Modal>
      )}
    </>
  );
}
