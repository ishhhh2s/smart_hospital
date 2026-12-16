import { useSearchParams } from 'react-router-dom';
import useFetch from '../../utils/useFetch';
import { fmtDate, fmtTime } from '../../utils/format';
import { EmptyState, ErrorAlert, Loader, PageHeader, StatusBadge } from '../../components/ui';

const MESSAGES = {
  waiting: 'Please be in the waiting area. We will notify you when your token is called.',
  in_consultation: 'Your token is being served. Please go to the consultation room.',
  completed: 'Your consultation is complete. Your medical record is available under Medical Records.',
  skipped: 'Your token was skipped because you were not present. Please contact the reception desk.',
  cancelled: 'This appointment was cancelled.',
};

export default function QueueStatus() {
  const [params, setParams] = useSearchParams();
  const apptId = params.get('appointment_id');
  const { data, loading, error, reload } = useFetch('/queue/my', { appointment_id: apptId || undefined }, { interval: 5000 });

  if (loading && !data) return <Loader />;
  const s = data?.status;

  return (
    <>
      <PageHeader title="Queue Status" subtitle="Real-time queue status for your appointment">
        {s && s.state !== 'upcoming' && <span className="badge text-bg-light border align-self-center"><span className="live-dot" />Live · refreshes every 5 s</span>}
      </PageHeader>
      <ErrorAlert error={error} onRetry={reload} />

      {!s && !error && <div className="card-soft"><EmptyState icon="bi-ticket-perforated" title="You have no active appointments">Book an appointment to get your queue token.</EmptyState></div>}

      {data?.todays?.length > 1 && (
        <div className="mb-3 d-flex flex-wrap gap-2">
          {data.todays.map((t) => (
            <button key={t.appointment_id} className={`btn btn-sm ${s?.appointment_id === t.appointment_id ? 'btn-primary' : 'btn-outline-primary'}`}
              onClick={() => setParams({ appointment_id: t.appointment_id })}>
              {t.doctor_name} · Token {t.token_number}
            </button>
          ))}
        </div>
      )}

      {s && (
        <>
          <div className="card-soft p-3 mb-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
            <div><div className="fw-bold">{s.doctor_name}</div><div className="small text-muted-sh">{s.specialization} · {fmtDate(s.appointment_date)} at {fmtTime(s.appointment_time)}</div></div>
            {s.state !== 'upcoming' && <StatusBadge status={s.state} />}
          </div>

          {s.state === 'upcoming' ? (
            <div className="alert alert-info"><i className="bi bi-info-circle me-2" />{s.message} Your token number will be visible in My Appointments.</div>
          ) : s.state === 'none' ? (
            <div className="alert alert-warning">{s.message}</div>
          ) : (
            <>
              <div className="row g-3 mb-3">
                <div className="col-12">
                  <div className="p-3 p-md-4 rounded-4 border" style={{ background: '#e9f8ef', borderColor: '#c8ecd6' }}>
                    <div className="row text-center align-items-center g-3">
                      <div className="col-6"><div className="text-muted-sh small">Your Token Number</div><div className="token-big text-success">{s.token_number}</div></div>
                      <div className="col-6 border-start">
                        <div className="text-muted-sh small"><i className="bi bi-clock me-1" />Estimated Time</div>
                        <div className="fs-2 fw-bold text-primary">{s.state === 'waiting' ? (s.eta_max === 0 ? 'You are next' : `${s.eta_min} – ${s.eta_max} mins`) : '—'}</div>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="col-6"><div className="card-soft p-3 h-100"><div className="small text-muted-sh">Current Token Being Served</div>
                  <div className="d-flex align-items-center gap-2 mt-1"><i className="bi bi-people-fill fs-3 text-primary" /><span className="fs-2 fw-bold text-primary">{s.now_serving_token ?? '—'}</span></div></div></div>
                <div className="col-6"><div className="card-soft p-3 h-100"><div className="small text-muted-sh">People Ahead of You</div>
                  <div className="d-flex align-items-center gap-2 mt-1"><i className="bi bi-person-lines-fill fs-3 text-warning" /><span className="fs-2 fw-bold text-warning">{s.people_ahead}</span></div></div></div>
              </div>

              <div className="card-soft mb-3">
                <div className="p-3 border-bottom"><h2 className="card-title m-0">Live Queue</h2></div>
                {s.live_queue.length ? (
                  <div className="table-responsive">
                    <table className="table mb-0 align-middle">
                      <thead><tr><th>Token No.</th><th>Patient Name</th><th className="text-end">Status</th></tr></thead>
                      <tbody>
                        {s.live_queue.map((e) => (
                          <tr key={e.token_number} className={e.is_me ? 'queue-row-me' : ''}>
                            <td className="fw-bold">{e.token_number}</td><td>{e.patient_name}</td><td className="text-end"><StatusBadge status={e.status} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : <div className="p-3 text-muted-sh">The queue is empty.</div>}
              </div>

              <div className={`alert ${s.state === 'in_consultation' ? 'alert-success' : 'alert-info'} mb-0`}><i className="bi bi-info-circle me-2" />{MESSAGES[s.state]}</div>
            </>
          )}
        </>
      )}
    </>
  );
}
