import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../../api/client';
import useFetch from '../../utils/useFetch';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { age, fmtDate, fmtTime, todayStr } from '../../utils/format';
import { Avatar, EmptyState, ErrorAlert, Loader, PageHeader } from '../../components/ui';

/** Consult Patient : shows the patient currently in consultation and saves diagnosis + prescription. */
export default function Consult() {
  const { user } = useAuth();
  const toast = useToast();
  const q = useFetch(`/queue/doctor/${user.doctorId}`, { date: todayStr() }, { interval: 10000 });
  const current = q.data?.summary?.current;
  const patientId = current?.patient_id;

  const patient = useFetch(patientId ? `/patients/${patientId}` : null, undefined, { enabled: !!patientId });
  const history = useFetch('/records', { patient_id: patientId }, { enabled: !!patientId });
  const [f, setF] = useState({ diagnosis: '', prescription: '', notes: '' });
  const [busy, setBusy] = useState(false);
  const [callBusy, setCallBusy] = useState(false);

  useEffect(() => { setF({ diagnosis: '', prescription: '', notes: '' }); }, [current?.appointment_id]);

  const callNext = async () => {
    setCallBusy(true);
    try { await api.post(`/queue/doctor/${user.doctorId}/call-next`); q.reload(); } catch (e) { toast.error(errMsg(e)); } finally { setCallBusy(false); }
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/records', { appointment_id: current.appointment_id, ...f });
      toast.success('Consultation completed and record saved');
      q.reload();
    } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };

  if (q.loading && !q.data) return <Loader />;
  const p = patient.data;

  return (
    <>
      <PageHeader title="Consult Patient" subtitle="Record the diagnosis and prescription for the patient in consultation" />
      <ErrorAlert error={q.error} onRetry={q.reload} />

      {!current ? (
        <div className="card-soft">
          <EmptyState icon="bi-person-workspace" title="No patient in consultation">
            {q.data?.summary?.next ? `Next in line: token #${q.data.summary.next.token_number} · ${q.data.summary.next.patient_name}` : 'No patients are waiting right now.'}
          </EmptyState>
          <div className="text-center pb-4">
            <button className="btn btn-primary" disabled={callBusy || !q.data?.summary?.next} onClick={callNext}>
              {callBusy ? <span className="spinner-border spinner-border-sm me-2" /> : <i className="bi bi-megaphone me-2" />}Call next patient
            </button>
            <Link to="/doctor/queue" className="btn btn-outline-secondary ms-2">Open queue</Link>
          </div>
        </div>
      ) : (
        <div className="row g-3">
          <div className="col-lg-4">
            <div className="card-soft p-3 mb-3">
              <div className="d-flex align-items-center gap-3 mb-3">
                <Avatar name={current.patient_name} size={56} />
                <div><div className="fw-bold fs-5">{current.patient_name}</div><span className="badge text-bg-success">Token #{current.token_number}</span></div>
              </div>
              <div className="small">
                <div className="py-1"><span className="text-muted-sh">Appointment:</span> {fmtTime(current.appointment_time)}</div>
                <div className="py-1"><span className="text-muted-sh">Reason:</span> {current.reason || '—'}</div>
                {p && <>
                  <div className="py-1"><span className="text-muted-sh">Age / Gender:</span> {p.date_of_birth ? `${age(p.date_of_birth)} yrs` : '—'} / {p.gender || '—'}</div>
                  <div className="py-1"><span className="text-muted-sh">Phone:</span> {p.phone || '—'}</div>
                </>}
              </div>
            </div>
            <div className="card-soft p-3">
              <h2 className="card-title mb-3">Previous records</h2>
              {history.loading ? <Loader /> : !history.data?.length ? <div className="text-muted-sh small">No earlier records for this patient.</div> : (
                <div style={{ maxHeight: 320, overflowY: 'auto' }}>
                  {history.data.map((r) => (
                    <div key={r.record_id} className="border-bottom pb-2 mb-2 small">
                      <div className="fw-600">{fmtDate(r.consultation_date)} · {r.doctor_name}</div>
                      <div>{r.diagnosis}</div>
                      <div className="text-muted-sh">{r.prescription}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="col-lg-8">
            <form className="card-soft p-3 p-md-4" onSubmit={save}>
              <h2 className="card-title mb-3">Consultation notes</h2>
              <div className="mb-3"><label className="form-label">Diagnosis *</label>
                <textarea className="form-control" rows={3} required value={f.diagnosis} onChange={(e) => setF({ ...f, diagnosis: e.target.value })} /></div>
              <div className="mb-3"><label className="form-label">Prescription</label>
                <textarea className="form-control" rows={4} placeholder="Medicine, dosage, duration…" value={f.prescription} onChange={(e) => setF({ ...f, prescription: e.target.value })} /></div>
              <div className="mb-3"><label className="form-label">Additional notes</label>
                <textarea className="form-control" rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></div>
              <button className="btn btn-success fw-bold" disabled={busy || !f.diagnosis.trim()}>
                {busy && <span className="spinner-border spinner-border-sm me-2" />}Save &amp; complete consultation
              </button>
              <div className="small text-muted-sh mt-2">Saving marks the token as completed and notifies the patient that the record is available.</div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
