import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import useFetch from '../../utils/useFetch';
import { fmtDate, fmtTime, todayStr } from '../../utils/format';
import { EmptyState, ErrorAlert, Loader, PageHeader, StatCard, StatusBadge } from '../../components/ui';

export default function DoctorDashboard() {
  const { user } = useAuth();
  const today = todayStr();
  const q = useFetch(`/queue/doctor/${user.doctorId}`, { date: today }, { interval: 8000 });

  if (q.loading && !q.data) return <Loader />;
  const s = q.data?.summary;
  const entries = (q.data?.entries || []).filter((e) => e.queue_status !== 'cancelled');

  return (
    <>
      <PageHeader title={`Good day, ${user.name}`} subtitle={`Today's schedule · ${fmtDate(today)}`}>
        <Link to="/doctor/queue" className="btn btn-outline-primary"><i className="bi bi-people me-2" />Manage queue</Link>
        <Link to="/doctor/consult" className="btn btn-primary"><i className="bi bi-clipboard2-pulse me-2" />Consult patient</Link>
      </PageHeader>
      <ErrorAlert error={q.error} onRetry={q.reload} />
      {s && (
        <>
          <div className="row g-3 mb-4">
            <div className="col-6 col-lg-3"><StatCard color="blue" icon="bi-calendar-event" iconColor="#1a73e8" label="Today's appointments" value={s.total} /></div>
            <div className="col-6 col-lg-3"><StatCard color="orange" icon="bi-hourglass-split" iconColor="#f28c1a" label="Waiting" value={s.waiting} /></div>
            <div className="col-6 col-lg-3"><StatCard color="green" icon="bi-check2-circle" iconColor="#1e9e57" label="Completed" value={s.completed} /></div>
            <div className="col-6 col-lg-3"><StatCard color="purple" icon="bi-megaphone" iconColor="#7c4dff" label="Now serving" value={s.current ? `#${s.current.token_number}` : '—'} /></div>
          </div>

          <div className="card-soft">
            <div className="p-3 border-bottom"><h2 className="card-title m-0">Today&apos;s patients</h2></div>
            {!entries.length ? <EmptyState icon="bi-calendar-x" title="No appointments today" /> : (
              <div className="table-responsive">
                <table className="table align-middle mb-0">
                  <thead><tr><th>Token</th><th>Patient</th><th>Time</th><th>Reason</th><th>Status</th></tr></thead>
                  <tbody>
                    {entries.map((e) => (
                      <tr key={e.queue_id}>
                        <td className="fw-bold">#{e.token_number}</td><td className="fw-600">{e.patient_name}</td><td>{fmtTime(e.appointment_time)}</td>
                        <td className="small">{e.reason || '—'}</td><td><StatusBadge status={e.queue_status} /></td>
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
