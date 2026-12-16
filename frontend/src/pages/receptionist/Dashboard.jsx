import { Link } from 'react-router-dom';
import useFetch from '../../utils/useFetch';
import { fmtDate } from '../../utils/format';
import { ErrorAlert, Loader, PageHeader, StatCard } from '../../components/ui';

export default function ReceptionistDashboard() {
  const { data, loading, error, reload } = useFetch('/queue/overview', undefined, { interval: 8000 });
  if (loading && !data) return <Loader />;
  const docs = data?.doctors || [];
  const sum = (k) => docs.reduce((a, d) => a + Number(d[k]), 0);

  return (
    <>
      <PageHeader title="Reception Desk" subtitle={`Live overview · ${fmtDate(data?.date)}`}>
        <Link to="/receptionist/register" className="btn btn-outline-primary"><i className="bi bi-person-plus me-2" />Register patient</Link>
        <Link to="/receptionist/book" className="btn btn-primary"><i className="bi bi-calendar-plus me-2" />Book appointment</Link>
      </PageHeader>
      <ErrorAlert error={error} onRetry={reload} />
      <div className="row g-3 mb-4">
        <div className="col-6 col-lg-3"><StatCard color="blue" icon="bi-calendar-event" iconColor="#1a73e8" label="Appointments today" value={sum('total')} /></div>
        <div className="col-6 col-lg-3"><StatCard color="orange" icon="bi-hourglass-split" iconColor="#f28c1a" label="Waiting" value={sum('waiting')} /></div>
        <div className="col-6 col-lg-3"><StatCard color="purple" icon="bi-megaphone" iconColor="#7c4dff" label="In consultation" value={sum('in_consultation')} /></div>
        <div className="col-6 col-lg-3"><StatCard color="green" icon="bi-check2-circle" iconColor="#1e9e57" label="Completed" value={sum('completed')} /></div>
      </div>

      <h2 className="h5 fw-bold mb-3">Doctors &amp; queues</h2>
      <div className="row g-3">
        {docs.map((d) => (
          <div className="col-md-6 col-xl-4" key={d.doctor_id}>
            <div className="card-soft p-3 h-100">
              <div className="d-flex justify-content-between align-items-start">
                <div><div className="fw-bold">{d.doctor_name}</div><div className="small text-muted-sh">{d.icon} {d.department_name}</div></div>
                <div className="text-end"><div className="small text-muted-sh">Now serving</div><div className="fs-4 fw-bold text-success">{d.current_token ? `#${d.current_token}` : '—'}</div></div>
              </div>
              <div className="d-flex gap-3 my-3 small">
                <span><strong>{d.waiting}</strong> waiting</span><span><strong>{d.completed}</strong> done</span><span><strong>{d.total}</strong> total</span>
              </div>
              <Link to={`/receptionist/queue?doctor=${d.doctor_id}`} className="btn btn-outline-primary btn-sm w-100">Manage queue</Link>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
