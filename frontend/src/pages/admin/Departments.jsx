import { useState } from 'react';
import api, { errMsg } from '../../api/client';
import useFetch from '../../utils/useFetch';
import { useToast } from '../../context/ToastContext';
import { ConfirmModal, ErrorAlert, Loader, Modal, PageHeader } from '../../components/ui';

export default function Departments() {
  const toast = useToast();
  const { data, loading, error, reload } = useFetch('/departments');
  const [form, setForm] = useState(null);
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      if (form.department_id) await api.put(`/departments/${form.department_id}`, form); else await api.post('/departments', form);
      toast.success('Department saved'); setForm(null); reload();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const remove = async () => {
    setBusy(true);
    try { await api.delete(`/departments/${del.department_id}`); toast.success('Department deleted'); setDel(null); reload(); }
    catch (e) { toast.error(errMsg(e)); setDel(null); } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader title="Departments & Specializations" subtitle="Departments patients can choose while booking">
        <button className="btn btn-primary" onClick={() => setForm({ department_name: '', description: '', icon: '🩺' })}><i className="bi bi-plus-lg me-2" />Add department</button>
      </PageHeader>
      <ErrorAlert error={error} onRetry={reload} />
      {loading && !data ? <Loader /> : (
        <div className="row g-3">
          {(data || []).map((d) => (
            <div className="col-md-6 col-xl-4" key={d.department_id}>
              <div className="card-soft p-3 h-100 d-flex flex-column">
                <div className="d-flex align-items-center gap-3">
                  <div style={{ fontSize: '2.2rem' }}>{d.icon}</div>
                  <div><div className="fw-bold">{d.department_name}</div><div className="small text-muted-sh">{d.doctor_count} active doctor{d.doctor_count === 1 ? '' : 's'}</div></div>
                </div>
                <p className="small text-muted-sh mt-2 flex-grow-1">{d.description || 'No description'}</p>
                <div className="d-flex gap-2">
                  <button className="btn btn-sm btn-outline-primary" onClick={() => setForm({ ...d })}>Edit</button>
                  <button className="btn btn-sm btn-outline-danger" onClick={() => setDel(d)}>Delete</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      {form && (
        <Modal title={form.department_id ? 'Edit department' : 'Add department'} onClose={() => setForm(null)}
          footer={<><button className="btn btn-outline-secondary" onClick={() => setForm(null)}>Cancel</button><button className="btn btn-primary" onClick={save} disabled={busy}>{busy && <span className="spinner-border spinner-border-sm me-2" />}Save</button></>}>
          <div className="row g-3">
            <div className="col-9"><label className="form-label">Name *</label><input className="form-control" value={form.department_name} onChange={(e) => setForm({ ...form, department_name: e.target.value })} /></div>
            <div className="col-3"><label className="form-label">Icon</label><input className="form-control text-center" maxLength={4} value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })} /></div>
            <div className="col-12"><label className="form-label">Description</label><textarea rows={2} className="form-control" value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          </div>
        </Modal>
      )}
      {del && <ConfirmModal danger busy={busy} title="Delete department?" message={`"${del.department_name}" will be removed. Departments that still have doctors cannot be deleted.`} confirmText="Delete" onConfirm={remove} onClose={() => setDel(null)} />}
    </>
  );
}
