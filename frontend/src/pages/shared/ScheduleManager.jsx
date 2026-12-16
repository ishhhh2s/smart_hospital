import { useState } from 'react';
import api, { errMsg } from '../../api/client';
import useFetch from '../../utils/useFetch';
import { useToast } from '../../context/ToastContext';
import { ConfirmModal, EmptyState, ErrorAlert, Loader, Modal, PageHeader } from '../../components/ui';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** Manage Schedule / Availability.  doctorId is only passed by the Admin. */
export default function ScheduleManager({ doctorId, title = 'My Schedule', subtitle = 'Set the days and hours you are available for appointments' }) {
  const toast = useToast();
  const { data, loading, error, reload } = useFetch('/schedule', doctorId ? { doctor_id: doctorId } : undefined);
  const [edit, setEdit] = useState(null); // {schedule_id?, day, start_time, end_time}
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      const body = { day: edit.day, start_time: edit.start_time, end_time: edit.end_time, doctor_id: doctorId };
      if (edit.schedule_id) await api.put(`/schedule/${edit.schedule_id}`, body); else await api.post('/schedule', body);
      toast.success('Schedule saved');
      setEdit(null);
      reload();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  const remove = async () => {
    setBusy(true);
    try { await api.delete(`/schedule/${del.schedule_id}`); toast.success('Session removed'); setDel(null); reload(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader title={title} subtitle={subtitle}>
        <button className="btn btn-primary" onClick={() => setEdit({ day: 'Monday', start_time: '09:00', end_time: '13:00' })}><i className="bi bi-plus-lg me-2" />Add session</button>
      </PageHeader>
      <ErrorAlert error={error} onRetry={reload} />
      {loading ? <Loader /> : (
        <div className="card-soft">
          {!data?.length ? <EmptyState icon="bi-calendar-x" title="No sessions yet">Add your working hours so patients can book slots.</EmptyState> : (
            <table className="table align-middle mb-0">
              <thead><tr><th>Day</th><th>From</th><th>To</th><th className="text-end">Actions</th></tr></thead>
              <tbody>
                {DAYS.flatMap((d) => data.filter((s) => s.day === d)).map((s) => (
                  <tr key={s.schedule_id}>
                    <td className="fw-600">{s.day}</td><td>{s.start_time}</td><td>{s.end_time}</td>
                    <td className="text-end text-nowrap">
                      <button className="btn btn-sm btn-outline-primary me-2" onClick={() => setEdit({ ...s })}>Edit</button>
                      <button className="btn btn-sm btn-outline-danger" onClick={() => setDel(s)}>Remove</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
      <p className="small text-muted-sh mt-3"><i className="bi bi-info-circle me-1" />Appointment slots are generated automatically from these sessions using the slot length set by the administrator.</p>

      {edit && (
        <Modal title={edit.schedule_id ? 'Edit session' : 'Add session'} onClose={() => setEdit(null)}
          footer={<><button className="btn btn-outline-secondary" onClick={() => setEdit(null)}>Cancel</button><button className="btn btn-primary" onClick={save} disabled={busy}>{busy && <span className="spinner-border spinner-border-sm me-2" />}Save</button></>}>
          <div className="mb-3"><label className="form-label">Day</label>
            <select className="form-select" value={edit.day} onChange={(e) => setEdit({ ...edit, day: e.target.value })}>{DAYS.map((d) => <option key={d}>{d}</option>)}</select></div>
          <div className="row g-3">
            <div className="col-6"><label className="form-label">Start time</label><input type="time" className="form-control" value={edit.start_time} onChange={(e) => setEdit({ ...edit, start_time: e.target.value })} /></div>
            <div className="col-6"><label className="form-label">End time</label><input type="time" className="form-control" value={edit.end_time} onChange={(e) => setEdit({ ...edit, end_time: e.target.value })} /></div>
          </div>
        </Modal>
      )}
      {del && <ConfirmModal danger busy={busy} title="Remove session?" message={`${del.day} ${del.start_time} – ${del.end_time} will no longer be available for new bookings. Existing appointments are not affected.`} confirmText="Remove" onConfirm={remove} onClose={() => setDel(null)} />}
    </>
  );
}
