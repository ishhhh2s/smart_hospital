import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import useFetch from '../../utils/useFetch';
import { fmtDate, fmtTime, todayStr } from '../../utils/format';
import { Avatar, ErrorAlert, Loader, PageHeader, StatCard, StatusBadge } from '../../components/ui';

export default function PatientDashboard() {
  const { user } = useAuth();
  const list = useFetch('/appointments', undefined, { interval: 15000 });
  const today = todayStr();

  if (list.loading) return <Loader />;
  const all = list.data || [];
  const upcoming = all.filter((a) => a.status === 'confirmed' && a.appointment_date >= today)
    .sort((a, b) => `${a.appointment_date}${a.appointment_time}`.localeCompare(`${b.appointment_date}${b.appointment_time}`));
  const active = all.find((a) => a.appointment_date === today && ['waiting', 'in_consultation'].includes(a.queue_status));
  const next = upcoming[0];

  return (
    <>
      <PageHeader title={`Welcome back, ${user.name.split(' ')[0]}!`} subtitle="Here is a quick look at your health visits" />
      <ErrorAlert error={list.error} onRetry={list.reload} />

      <div className="row g-3 mb-4">
        <div className="col-md-4"><StatCard color="blue" icon="bi-calendar-event" iconColor="#1a73e8" label="Upcoming Appointment" value={upcoming.length} link="/patient/appointments" linkText="View all" /></div>
        <div className="col-md-4"><StatCard color="green" icon="bi-ticket-perforated" iconColor="#1e9e57" label="Queue Token" value={active ? active.token_number : '—'} link="/patient/queue" linkText="View status" /></div>
        <div className="col-md-4"><StatCard color="purple" icon="bi-calendar2-week" iconColor="#7c4dff" label="Total Appointments" value={all.length} link="/patient/appointments" linkText="View history" /></div>
      </div>

      <div className="row g-3">
        <div className="col-lg-7">
          <div className="card-soft p-3 p-md-4 h-100">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h2 className="card-title m-0">Upcoming Appointment</h2>
              <Link to="/patient/appointments" className="text-decoration-none small">View Details</Link>
            </div>
            {next ? (
              <div className="d-flex align-items-center gap-3 flex-wrap">
                <Avatar name={next.doctor_name} size={64} />
                <div className="flex-grow-1">
                  <div className="fw-bold fs-5">{next.doctor_name}</div>
                  <div className="text-muted-sh">{next.specialization}</div>
                  <div className="small mt-1"><i className="bi bi-calendar3 me-1" />{next.appointment_date === today ? 'Today' : fmtDate(next.appointment_date)}
                    <i className="bi bi-clock ms-3 me-1" />{fmtTime(next.appointment_time)}
                    <span className="ms-3"><i className="bi bi-ticket-perforated me-1" />Token {next.token_number}</span></div>
                </div>
                <StatusBadge status={next.status} />
              </div>
            ) : (
              <div className="text-center text-muted-sh py-4">
                <i className="bi bi-calendar-plus fs-1 d-block mb-2 opacity-50" />
                No upcoming appointments.
                <div className="mt-2"><Link to="/patient/book" className="btn btn-primary btn-sm">Book now</Link></div>
              </div>
            )}
          </div>
        </div>
        <div className="col-lg-5">
          <div className="card-soft p-3 p-md-4 h-100">
            <h2 className="card-title mb-3">Quick Actions</h2>
            <div className="row g-2">
              {[['/patient/book', 'bi-calendar-plus', 'Book Appointment', '#1a73e8'], ['/patient/queue', 'bi-people-fill', 'Queue Status', '#1e9e57'],
                ['/patient/records', 'bi-file-earmark-medical', 'Medical Records', '#7c4dff'], ['/patient/profile', 'bi-person-circle', 'Profile', '#f28c1a']].map(([to, icon, label, color]) => (
                <div className="col-6" key={to}><Link to={to} className="tile"><i className={`bi ${icon}`} style={{ color }} />{label}</Link></div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
