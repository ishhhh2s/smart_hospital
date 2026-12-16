import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import useFetch from '../../utils/useFetch';
import { addDays, fmtDate, todayStr } from '../../utils/format';
import { ErrorAlert, Loader, PageHeader, StatCard } from '../../components/ui';

export default function AdminDashboard() {
  const today = todayStr();
  const { data, loading, error, reload } = useFetch('/reports/summary', { from: addDays(today, -13), to: today }, { interval: 15000 });
  if (loading && !data) return <Loader />;
  const chart = (data?.by_day || []).map((d) => ({ ...d, label: fmtDate(d.date).slice(0, -5) }));

  return (
    <>
      <PageHeader title="Administration" subtitle={`Hospital overview · ${fmtDate(today)}`}>
        <Link to="/admin/users" className="btn btn-outline-primary"><i className="bi bi-people me-2" />Manage users</Link>
        <Link to="/admin/reports" className="btn btn-primary"><i className="bi bi-bar-chart-line me-2" />Full reports</Link>
      </PageHeader>
      <ErrorAlert error={error} onRetry={reload} />
      {data && (
        <>
          <div className="row g-3 mb-3">
            <div className="col-6 col-lg-3"><StatCard color="blue" icon="bi-person-heart" iconColor="#1a73e8" label="Patients" value={data.users.patient} link="/admin/users" linkText="Manage" /></div>
            <div className="col-6 col-lg-3"><StatCard color="green" icon="bi-heart-pulse" iconColor="#1e9e57" label="Doctors" value={data.users.doctor} link="/admin/users" linkText="Manage" /></div>
            <div className="col-6 col-lg-3"><StatCard color="purple" icon="bi-headset" iconColor="#7c4dff" label="Receptionists" value={data.users.receptionist} /></div>
            <div className="col-6 col-lg-3"><StatCard color="orange" icon="bi-shield-check" iconColor="#f28c1a" label="Admins" value={data.users.admin} /></div>
          </div>
          <div className="row g-3 mb-3">
            <div className="col-6 col-lg-3"><StatCard color="blue" icon="bi-calendar-event" iconColor="#1a73e8" label="Appointments today" value={data.today.total} /></div>
            <div className="col-6 col-lg-3"><StatCard color="orange" icon="bi-hourglass-split" iconColor="#f28c1a" label="Waiting now" value={data.today.waiting} /></div>
            <div className="col-6 col-lg-3"><StatCard color="purple" icon="bi-megaphone" iconColor="#7c4dff" label="In consultation" value={data.today.in_consultation} /></div>
            <div className="col-6 col-lg-3"><StatCard color="green" icon="bi-check2-circle" iconColor="#1e9e57" label="Completed today" value={data.today.completed} /></div>
          </div>
          <div className="card-soft p-3">
            <h2 className="card-title">Appointments – last 14 days</h2>
            <div style={{ height: 260 }}>
              <ResponsiveContainer>
                <BarChart data={chart} margin={{ left: -20 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="label" fontSize={11} /><YAxis allowDecimals={false} fontSize={11} /><Tooltip />
                  <Bar dataKey="total" name="Appointments" fill="#1a73e8" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </>
  );
}
