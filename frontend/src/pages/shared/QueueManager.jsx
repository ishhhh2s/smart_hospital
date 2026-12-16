import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { errMsg } from '../../api/client';
import useFetch from '../../utils/useFetch';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { fmtDate, fmtTime, todayStr } from '../../utils/format';
import { EmptyState, ErrorAlert, Loader, PageHeader, StatusBadge } from '../../components/ui';

/** Manage Queue – shared by Doctor (own queue) and Receptionist (any doctor). */
export default function QueueManager() {
  const { user } = useAuth();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const isDoctor = user.role === 'doctor';
  const doctors = useFetch('/doctors', undefined, { enabled: !isDoctor });
  const [busy, setBusy] = useState('');

  const doctorId = isDoctor ? user.doctorId : Number(params.get('doctor')) || doctors.data?.[0]?.doctor_id;
  const today = todayStr();
  const q = useFetch(doctorId ? `/queue/doctor/${doctorId}` : null, { date: today }, { interval: 5000, enabled: !!doctorId });

  useEffect(() => { document.title = 'Manage Queue – Smart Hospital'; }, []);

  const run = async (key, fn, okMsg) => {
    setBusy(key);
    try {
      const res = await fn();
      toast.success(okMsg || res?.data?.message || 'Done');
      q.reload();
    } catch (e) {
      toast.error(errMsg(e));
      q.reload();
    } finally {
      setBusy('');
    }
  };

  const post = (path) => () => api.post(path);
  const s = q.data?.summary;
  const entries = q.data?.entries || [];
  const current = s?.current;

  return (
    <>
      <PageHeader title="Manage Queue" subtitle={`Live queue for ${fmtDate(today)}`}>
        <span className="badge text-bg-light border align-self-center"><span className="live-dot" />Live</span>
        {!isDoctor && (
          <select className="form-select w-auto" value={doctorId || ''} onChange={(e) => setParams({ doctor: e.target.value })}>
            {(doctors.data || []).map((d) => <option key={d.doctor_id} value={d.doctor_id}>{d.name} – {d.department_name}</option>)}
          </select>
        )}
      </PageHeader>

      <ErrorAlert error={q.error} onRetry={q.reload} />
      {!s ? (q.error ? null : <Loader />) : (
        <>
          <div className="row g-3 mb-3">
            <div className="col-6 col-lg-3"><div className="card-soft p-3 h-100"><div className="small text-muted-sh">Now serving</div><div className="fs-2 fw-bold text-success">{current ? `#${current.token_number}` : '—'}</div></div></div>
            <div className="col-6 col-lg-3"><div className="card-soft p-3 h-100"><div className="small text-muted-sh">Waiting</div><div className="fs-2 fw-bold text-primary">{s.waiting}</div></div></div>
            <div className="col-6 col-lg-3"><div className="card-soft p-3 h-100"><div className="small text-muted-sh">Completed</div><div className="fs-2 fw-bold">{s.completed}</div></div></div>
            <div className="col-6 col-lg-3"><div className="card-soft p-3 h-100"><div className="small text-muted-sh">Skipped</div><div className="fs-2 fw-bold text-warning">{s.skipped}</div></div></div>
          </div>

          <div className="card-soft p-3 mb-3 d-flex flex-wrap align-items-center justify-content-between gap-3">
            {current ? (
              <div>
                <div className="small text-muted-sh">In consultation</div>
                <div className="fw-bold fs-5">Token #{current.token_number} · {current.patient_name}</div>
                <div className="small text-muted-sh">{current.reason || 'No reason given'}</div>
              </div>
            ) : (
              <div><div className="fw-bold fs-5">No patient in consultation</div><div className="small text-muted-sh">{s.next ? `Next: token #${s.next.token_number} · ${s.next.patient_name}` : 'No patients are waiting'}</div></div>
            )}
            <div className="d-flex gap-2 flex-wrap">
              {current && isDoctor && <Link to="/doctor/consult" className="btn btn-success"><i className="bi bi-clipboard2-pulse me-2" />Open consultation</Link>}
              {current && <button className="btn btn-outline-success" disabled={!!busy} onClick={() => run('complete', post(`/queue/${current.queue_id}/complete`))}>Mark completed</button>}
              <button className="btn btn-primary" disabled={!!busy || !!current || !s.next} onClick={() => run('next', post(`/queue/doctor/${doctorId}/call-next`), 'Next patient called')}>
                {busy === 'next' ? <span className="spinner-border spinner-border-sm me-2" /> : <i className="bi bi-megaphone me-2" />}Call next patient
              </button>
            </div>
          </div>

          <div className="card-soft">
            {!entries.length ? <EmptyState icon="bi-people" title="No appointments in the queue today" /> : (
              <div className="table-responsive">
                <table className="table align-middle mb-0">
                  <thead><tr><th>Token</th><th>Patient</th><th>Appt. time</th><th>Reason</th><th>Status</th><th className="text-end">Actions</th></tr></thead>
                  <tbody>
                    {entries.map((e) => (
                      <tr key={e.queue_id} className={e.queue_status === 'in_consultation' ? 'table-success' : ''}>
                        <td className="fw-bold fs-5">#{e.token_number}</td>
                        <td><div className="fw-600">{e.patient_name}</div><div className="small text-muted-sh">{e.patient_phone || ''}</div></td>
                        <td>{fmtTime(e.appointment_time)}</td>
                        <td className="small">{e.reason || '—'}</td>
                        <td><StatusBadge status={e.queue_status} />{e.position && e.queue_status === 'waiting' && <div className="small text-muted-sh mt-1">Position {e.position}</div>}</td>
                        <td className="text-end text-nowrap">
                          {e.queue_status === 'waiting' && (
                            <>
                              <button className="btn btn-sm btn-outline-primary me-2" disabled={!!busy || !!current} title={current ? 'Complete the current consultation first' : ''}
                                onClick={() => run(`call${e.queue_id}`, post(`/queue/${e.queue_id}/call`))}>Call</button>
                              <button className="btn btn-sm btn-outline-warning" disabled={!!busy} onClick={() => run(`skip${e.queue_id}`, post(`/queue/${e.queue_id}/skip`))}>Skip</button>
                            </>
                          )}
                          {e.queue_status === 'in_consultation' && <button className="btn btn-sm btn-outline-success" disabled={!!busy} onClick={() => run(`c${e.queue_id}`, post(`/queue/${e.queue_id}/complete`))}>Complete</button>}
                          {e.queue_status === 'skipped' && <button className="btn btn-sm btn-outline-secondary" disabled={!!busy} onClick={() => run(`r${e.queue_id}`, post(`/queue/${e.queue_id}/requeue`))}>Re-add</button>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
}
