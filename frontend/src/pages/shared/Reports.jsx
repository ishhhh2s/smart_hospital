import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api, { errMsg } from '../../api/client';
import useFetch from '../../utils/useFetch';
import { useToast } from '../../context/ToastContext';
import { addDays, downloadCSV, fmtDate, fmtTime, todayStr } from '../../utils/format';
import { ErrorAlert, Loader, PageHeader, StatCard } from '../../components/ui';

const PIE = ['#1a73e8', '#1e9e57', '#7c4dff', '#f28c1a', '#d6336c', '#0b8a9b', '#5c6bc0', '#8d6e63'];

/** Generate Reports / View Reports & Analytics (Receptionist + Admin) */
export default function Reports() {
  const toast = useToast();
  const today = todayStr();
  const [range, setRange] = useState({ from: addDays(today, -29), to: today });
  const [draft, setDraft] = useState(range);
  const [exporting, setExporting] = useState(false);
  const { data, loading, error, reload } = useFetch('/reports/summary', range);

  const preset = (days) => { const r = { from: addDays(today, -(days - 1)), to: today }; setDraft(r); setRange(r); };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const { data: d } = await api.get('/reports/appointments', { params: range });
      downloadCSV(`appointments_${range.from}_to_${range.to}.csv`, [
        { label: 'Appointment ID', value: 'appointment_id' }, { label: 'Date', value: 'appointment_date' }, { label: 'Time', value: (r) => fmtTime(r.appointment_time) },
        { label: 'Patient', value: 'patient_name' }, { label: 'Phone', value: 'patient_phone' }, { label: 'Doctor', value: 'doctor_name' },
        { label: 'Department', value: 'department_name' }, { label: 'Token', value: 'token_number' }, { label: 'Status', value: 'status' },
      ], d.rows);
      toast.success(`Exported ${d.rows.length} appointments`);
    } catch (e) { toast.error(errMsg(e)); } finally { setExporting(false); }
  };

  const t = data?.totals;
  const chartDays = (data?.by_day || []).map((d) => ({ ...d, label: fmtDate(d.date).slice(0, -5) }));

  return (
    <>
      <PageHeader title="Reports & Analytics" subtitle="Appointments, queue performance and department load">
        <button className="btn btn-outline-secondary" onClick={() => window.print()}><i className="bi bi-printer me-2" />Print</button>
        <button className="btn btn-primary" onClick={exportCsv} disabled={exporting}>{exporting ? <span className="spinner-border spinner-border-sm me-2" /> : <i className="bi bi-download me-2" />}Export CSV</button>
      </PageHeader>

      <div className="card-soft p-3 mb-3">
        <div className="row g-2 align-items-end">
          <div className="col-6 col-md-3"><label className="form-label small mb-1">From</label><input type="date" className="form-control" max={draft.to} value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} /></div>
          <div className="col-6 col-md-3"><label className="form-label small mb-1">To</label><input type="date" className="form-control" min={draft.from} value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} /></div>
          <div className="col-auto"><button className="btn btn-primary" onClick={() => setRange(draft)}>Generate</button></div>
          <div className="col-auto ms-md-auto d-flex gap-2">
            {[7, 30, 90].map((d) => <button key={d} className="btn btn-outline-secondary btn-sm" onClick={() => preset(d)}>Last {d} days</button>)}
          </div>
        </div>
      </div>

      <ErrorAlert error={error} onRetry={reload} />
      {loading && !data ? <Loader /> : t && (
        <>
          <div className="row g-3 mb-3">
            <div className="col-6 col-lg-2"><StatCard color="blue" icon="bi-calendar-event" iconColor="#1a73e8" label="Total" value={t.total} /></div>
            <div className="col-6 col-lg-2"><StatCard color="green" icon="bi-check2-circle" iconColor="#1e9e57" label="Completed" value={t.completed} /></div>
            <div className="col-6 col-lg-2"><StatCard color="red" icon="bi-x-circle" iconColor="#dc3545" label="Cancelled" value={t.cancelled} /></div>
            <div className="col-6 col-lg-2"><StatCard color="orange" icon="bi-person-x" iconColor="#f28c1a" label="No-show" value={t.no_show} /></div>
            <div className="col-6 col-lg-2"><StatCard color="purple" icon="bi-people" iconColor="#7c4dff" label="Unique patients" value={t.unique_patients} /></div>
            <div className="col-6 col-lg-2"><StatCard color="blue" icon="bi-stopwatch" iconColor="#1a73e8" label="Avg consult (min)" value={data.avg_consult_minutes ?? '—'} /></div>
          </div>

          <div className="row g-3 mb-3">
            <div className="col-lg-8">
              <div className="card-soft p-3 h-100">
                <h2 className="card-title">Appointments per day</h2>
                <div style={{ height: 280 }}>
                  <ResponsiveContainer>
                    <BarChart data={chartDays} margin={{ left: -20 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="label" fontSize={11} interval="preserveStartEnd" minTickGap={18} />
                      <YAxis allowDecimals={false} fontSize={11} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="completed" name="Completed" stackId="a" fill="#1e9e57" />
                      <Bar dataKey="cancelled" name="Cancelled" stackId="a" fill="#dc3545" />
                      <Bar dataKey={(d) => d.total - d.completed - d.cancelled} name="Other" stackId="a" fill="#1a73e8" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
            <div className="col-lg-4">
              <div className="card-soft p-3 h-100">
                <h2 className="card-title">By department</h2>
                {data.by_department.some((d) => d.total > 0) ? (
                  <div style={{ height: 280 }}>
                    <ResponsiveContainer>
                      <PieChart>
                        <Pie data={data.by_department.filter((d) => d.total > 0)} dataKey="total" nameKey="department_name" innerRadius={50} outerRadius={90} paddingAngle={2}>
                          {data.by_department.filter((d) => d.total > 0).map((d, i) => <Cell key={d.department_name} fill={PIE[i % PIE.length]} />)}
                        </Pie>
                        <Tooltip /><Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                ) : <div className="text-muted-sh py-5 text-center">No data for this period</div>}
              </div>
            </div>
          </div>

          <div className="card-soft">
            <div className="p-3 border-bottom"><h2 className="card-title m-0">Doctor performance</h2></div>
            <div className="table-responsive">
              <table className="table align-middle mb-0">
                <thead><tr><th>Doctor</th><th>Department</th><th className="text-end">Total</th><th className="text-end">Completed</th><th className="text-end">Cancelled</th><th className="text-end">No-show</th><th className="text-end">Avg consult (min)</th></tr></thead>
                <tbody>
                  {data.by_doctor.map((d) => (
                    <tr key={d.doctor_id}><td className="fw-600">{d.doctor_name}</td><td>{d.department_name}</td><td className="text-end">{d.total}</td><td className="text-end">{d.completed}</td>
                      <td className="text-end">{d.cancelled}</td><td className="text-end">{d.no_show}</td><td className="text-end">{d.avg_consult_minutes ?? '—'}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </>
  );
}
