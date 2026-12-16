import { useState } from 'react';
import api, { errMsg } from '../../api/client';
import useFetch from '../../utils/useFetch';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { fmtDate } from '../../utils/format';
import { Avatar, EmptyState, ErrorAlert, Loader, Modal, PageHeader } from '../../components/ui';

/** Doctor -> Medical Records : search a patient, read their history, update records you wrote. */
export default function DoctorRecords() {
  const { user } = useAuth();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [patient, setPatient] = useState(null);
  const [edit, setEdit] = useState(null);
  const [busy, setBusy] = useState(false);

  const found = useFetch('/patients', { q }, { enabled: q.trim().length >= 2 && !patient });
  const records = useFetch('/records', { patient_id: patient?.patient_id });

  const save = async () => {
    setBusy(true);
    try {
      await api.put(`/records/${edit.record_id}`, { diagnosis: edit.diagnosis, prescription: edit.prescription, notes: edit.notes });
      toast.success('Record updated');
      setEdit(null);
      records.reload();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader title="Medical Records" subtitle={patient ? `History of ${patient.name}` : 'Records you have written · search a patient to see their full history'} />

      <div className="card-soft p-3 mb-3">
        {patient ? (
          <div className="d-flex align-items-center justify-content-between">
            <div className="d-flex align-items-center gap-3"><Avatar name={patient.name} size={44} /><div><div className="fw-bold">{patient.name}</div><div className="small text-muted-sh">{patient.phone || patient.email}</div></div></div>
            <button className="btn btn-outline-secondary btn-sm" onClick={() => { setPatient(null); setQ(''); }}>Clear</button>
          </div>
        ) : (
          <>
            <input className="form-control" placeholder="Search patient by name, phone or email…" value={q} onChange={(e) => setQ(e.target.value)} />
            {q.trim().length >= 2 && (
              <div className="list-group mt-2">
                {found.loading ? <div className="list-group-item small text-muted-sh">Searching…</div> : !found.data?.length ? <div className="list-group-item small text-muted-sh">No patient found</div> :
                  found.data.map((p) => <button key={p.patient_id} className="list-group-item list-group-item-action" onClick={() => setPatient(p)}><span className="fw-600">{p.name}</span> <span className="small text-muted-sh">· {p.phone || p.email}</span></button>)}
              </div>
            )}
          </>
        )}
      </div>

      <ErrorAlert error={records.error} onRetry={records.reload} />
      {records.loading ? <Loader /> : !records.data?.length ? <div className="card-soft"><EmptyState icon="bi-file-earmark-medical" title="No records found" /></div> : (
        <div className="row g-3">
          {records.data.map((r) => (
            <div className="col-lg-6" key={r.record_id}>
              <div className="card-soft p-3 h-100">
                <div className="d-flex justify-content-between align-items-start mb-2">
                  <div><div className="fw-bold">{r.patient_name}</div><div className="small text-muted-sh">{r.doctor_name} · {fmtDate(r.consultation_date)}</div></div>
                  {r.doctor_id === user.doctorId && <button className="btn btn-sm btn-outline-primary" onClick={() => setEdit({ ...r })}><i className="bi bi-pencil me-1" />Update</button>}
                </div>
                <div className="mb-2"><div className="small text-muted-sh fw-600">DIAGNOSIS</div>{r.diagnosis}</div>
                <div className="mb-2"><div className="small text-muted-sh fw-600">PRESCRIPTION</div><span style={{ whiteSpace: 'pre-line' }}>{r.prescription || '—'}</span></div>
                {r.notes && <div><div className="small text-muted-sh fw-600">NOTES</div>{r.notes}</div>}
              </div>
            </div>
          ))}
        </div>
      )}

      {edit && (
        <Modal title="Update medical record" onClose={() => setEdit(null)}
          footer={<><button className="btn btn-outline-secondary" onClick={() => setEdit(null)}>Cancel</button><button className="btn btn-primary" onClick={save} disabled={busy || !edit.diagnosis?.trim()}>{busy && <span className="spinner-border spinner-border-sm me-2" />}Save</button></>}>
          <div className="mb-3"><label className="form-label">Diagnosis *</label><textarea rows={3} className="form-control" value={edit.diagnosis} onChange={(e) => setEdit({ ...edit, diagnosis: e.target.value })} /></div>
          <div className="mb-3"><label className="form-label">Prescription</label><textarea rows={4} className="form-control" value={edit.prescription || ''} onChange={(e) => setEdit({ ...edit, prescription: e.target.value })} /></div>
          <div><label className="form-label">Notes</label><textarea rows={2} className="form-control" value={edit.notes || ''} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} /></div>
        </Modal>
      )}
    </>
  );
}
