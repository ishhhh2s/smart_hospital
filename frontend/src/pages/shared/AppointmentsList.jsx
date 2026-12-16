import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../../api/client';
import useFetch from '../../utils/useFetch';
import { useToast } from '../../context/ToastContext';
import { fmtDate, fmtTime, todayStr } from '../../utils/format';
import { Avatar, ConfirmModal, EmptyState, ErrorAlert, Loader, PageHeader, StatusBadge } from '../../components/ui';

/** View / search / cancel appointments. role = patient | doctor | receptionist */
export default function AppointmentsList({ role }) {
  const toast = useToast();
  const today = todayStr();
  const isPatient = role === 'patient';
  const isReceptionist = role === 'receptionist';

  const [tab, setTab] = useState('upcoming');
  const [f, setF] = useState({ date: isPatient ? '' : today, status: '', q: '', doctor_id: '' });
  const [target, setTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  const params = isPatient
    ? {}
    : { date: f.date || undefined, status: f.status || undefined, q: f.q || undefined, doctor_id: f.doctor_id || undefined, sort: f.date ? 'asc' : 'desc' };
  const list = useFetch('/appointments', params);
  const doctors = useFetch('/doctors', undefined, { enabled: isReceptionist });

  const rows = useMemo(() => {
    const all = list.data || [];
    if (!isPatient) return all;
    const upcoming = (a) => a.status === 'confirmed' && a.appointment_date >= today;
    if (tab === 'upcoming') return all.filter(upcoming).sort((a, b) => `${a.appointment_date}${a.appointment_time}`.localeCompare(`${b.appointment_date}${b.appointment_time}`));
    if (tab === 'history') return all.filter((a) => !upcoming(a));
    return all;
  }, [list.data, tab, isPatient, today]);

  const cancel = async () => {
    setBusy(true);
    try {
      await api.patch(`/appointments/${target.appointment_id}/cancel`);
      toast.success('Appointment cancelled');
      setTarget(null);
      list.reload();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const canCancel = (a) => a.status === 'confirmed' && a.queue_status !== 'in_consultation' && (!isPatient || a.appointment_date >= today);

  return (
    <>
      <PageHeader title={isPatient ? 'My Appointments' : 'Appointments'} subtitle={isPatient ? 'View and manage your appointments' : 'Search and manage appointments'}>
        {(isPatient || isReceptionist) && <Link to={isPatient ? '/patient/book' : '/receptionist/book'} className="btn btn-primary"><i className="bi bi-calendar-plus me-2" />Book Appointment</Link>}
      </PageHeader>

      <div className="card-soft">
        <div className="p-3 border-bottom">
          {isPatient ? (
            <ul className="nav nav-pills gap-1">
              {[['upcoming', 'Upcoming'], ['history', 'History'], ['all', 'All']].map(([k, l]) => (
                <li className="nav-item" key={k}><button className={`nav-link ${tab === k ? 'active' : ''}`} onClick={() => setTab(k)}>{l}</button></li>
              ))}
            </ul>
          ) : (
            <div className="row g-2">
              <div className="col-6 col-md-3">
                <input type="date" className="form-control" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
              </div>
              <div className="col-6 col-md-2">
                <select className="form-select" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
                  <option value="">All status</option><option value="confirmed">Confirmed</option><option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option><option value="no_show">No-show</option>
                </select>
              </div>
              {isReceptionist && (
                <div className="col-6 col-md-3">
                  <select className="form-select" value={f.doctor_id} onChange={(e) => setF({ ...f, doctor_id: e.target.value })}>
                    <option value="">All doctors</option>
                    {(doctors.data || []).map((d) => <option key={d.doctor_id} value={d.doctor_id}>{d.name}</option>)}
                  </select>
                </div>
              )}
              <div className="col-6 col-md-3">
                <input className="form-control" placeholder="Search patient…" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
              </div>
              <div className="col-auto">
                <button className="btn btn-outline-secondary" onClick={() => setF({ date: '', status: '', q: '', doctor_id: '' })}>Clear</button>
              </div>
            </div>
          )}
        </div>

        {list.loading ? <Loader /> : list.error ? <div className="p-3"><ErrorAlert error={list.error} onRetry={list.reload} /></div> : !rows.length ? (
          <EmptyState icon="bi-calendar-x" title="No appointments found">{isPatient && tab === 'upcoming' ? 'Book your first appointment to get a queue token.' : 'Try changing the filters.'}</EmptyState>
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0">
              <thead>
                <tr><th>Date &amp; Time</th>{role !== 'patient' && <th>Patient</th>}{role !== 'doctor' && <th>Doctor</th>}<th>Token</th><th>Status</th><th className="text-end">Action</th></tr>
              </thead>
              <tbody>
                {rows.map((a) => (
                  <tr key={a.appointment_id}>
                    <td><div className="fw-600">{fmtDate(a.appointment_date)}</div><div className="small text-muted-sh">{fmtTime(a.appointment_time)}</div></td>
                    {role !== 'patient' && <td><div className="d-flex align-items-center gap-2"><Avatar name={a.patient_name} size={32} /><div><div className="fw-600">{a.patient_name}</div><div className="small text-muted-sh">{a.patient_phone || ''}</div></div></div></td>}
                    {role !== 'doctor' && <td><div className="fw-600">{a.doctor_name}</div><div className="small text-muted-sh">{a.department_name}</div></td>}
                    <td><span className="fw-bold">#{a.token_number}</span>{a.queue_status === 'waiting' && a.position && a.appointment_date === today && <div className="small text-muted-sh">Position {a.position}</div>}</td>
                    <td>
                      <StatusBadge status={a.status} />
                      {a.status === 'confirmed' && a.queue_status === 'in_consultation' && <div className="small text-success mt-1">In consultation</div>}
                    </td>
                    <td className="text-end text-nowrap">
                      {isPatient && a.status === 'confirmed' && a.appointment_date === today && <Link to={`/patient/queue?appointment_id=${a.appointment_id}`} className="btn btn-sm btn-outline-primary me-2">Queue</Link>}
                      {isPatient && <Link to={`/patient/confirmation/${a.appointment_id}`} className="btn btn-sm btn-outline-secondary me-2">Details</Link>}
                      {canCancel(a) && <button className="btn btn-sm btn-outline-danger" onClick={() => setTarget(a)}>Cancel</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {target && (
        <ConfirmModal danger busy={busy} title="Cancel appointment?" confirmText="Yes, cancel"
          message={`${isPatient ? 'Your' : `${target.patient_name}'s`} appointment with ${target.doctor_name} on ${fmtDate(target.appointment_date)} at ${fmtTime(target.appointment_time)} will be cancelled and the slot released.`}
          onConfirm={cancel} onClose={() => setTarget(null)} />
      )}
    </>
  );
}
