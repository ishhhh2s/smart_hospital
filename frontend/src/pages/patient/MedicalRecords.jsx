import useFetch from '../../utils/useFetch';
import { fmtDate } from '../../utils/format';
import { Avatar, EmptyState, ErrorAlert, Loader, PageHeader } from '../../components/ui';

export default function MedicalRecords() {
  const { data, loading, error, reload } = useFetch('/records');
  return (
    <>
      <PageHeader title="Medical Records" subtitle="Your diagnoses and prescriptions from past consultations" />
      <ErrorAlert error={error} onRetry={reload} />
      {loading ? <Loader /> : !data?.length ? (
        <div className="card-soft"><EmptyState icon="bi-file-earmark-medical" title="No medical records yet">Records appear here after a doctor completes your consultation.</EmptyState></div>
      ) : (
        <div className="row g-3">
          {data.map((r) => (
            <div className="col-lg-6" key={r.record_id}>
              <div className="card-soft p-3 h-100">
                <div className="d-flex align-items-center gap-3 mb-3">
                  <Avatar name={r.doctor_name} size={44} />
                  <div className="flex-grow-1"><div className="fw-bold">{r.doctor_name}</div><div className="small text-muted-sh">{r.specialization} · {r.department_name}</div></div>
                  <span className="badge text-bg-light border"><i className="bi bi-calendar3 me-1" />{fmtDate(r.consultation_date)}</span>
                </div>
                <div className="mb-2"><div className="small text-muted-sh fw-600">DIAGNOSIS</div><div>{r.diagnosis}</div></div>
                <div className="mb-2"><div className="small text-muted-sh fw-600">PRESCRIPTION</div><div style={{ whiteSpace: 'pre-line' }}>{r.prescription || '—'}</div></div>
                {r.notes && <div><div className="small text-muted-sh fw-600">DOCTOR&apos;S NOTES</div><div style={{ whiteSpace: 'pre-line' }}>{r.notes}</div></div>}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
