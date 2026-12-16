import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import api, { errMsg } from '../../api/client';
import useFetch from '../../utils/useFetch';
import { useToast } from '../../context/ToastContext';
import { addDays, fmtDate, fmtTime, todayStr, weekday } from '../../utils/format';
import { Avatar, ErrorAlert, Loader, PageHeader } from '../../components/ui';
import { DoctorCard, DoctorProfileModal } from '../../components/DoctorCard';

const STEPS = ['Select Department', 'Select Doctor', 'Select Date & Time', 'Confirm Appointment'];

/**
 * 4-step booking wizard (Select Department -> Doctor -> Date & Time -> Confirm).
 * mode="patient": books for the logged-in patient.  mode="receptionist": also asks which patient.
 */
export default function BookAppointment({ mode = 'patient' }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const location = useLocation();
  const staff = mode === 'receptionist';
  const base = staff ? '/receptionist' : '/patient';

  const [step, setStep] = useState(1);
  const [dept, setDept] = useState(null);
  const [doctor, setDoctor] = useState(null);
  const [date, setDate] = useState('');
  const [slot, setSlot] = useState('');
  const [reason, setReason] = useState('');
  const [patient, setPatient] = useState(location.state?.patient || null);
  const [search, setSearch] = useState('');
  const [profile, setProfile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const depts = useFetch('/departments');
  const cfg = useFetch('/settings/public');
  const doctors = useFetch('/doctors', { department_id: dept?.department_id, q: search || undefined }, { enabled: !!dept });
  const slots = useFetch(doctor ? `/doctors/${doctor.doctor_id}/slots` : null, { date }, { enabled: !!doctor && !!date });

  const today = todayStr();
  const maxDate = addDays(today, cfg.data?.max_advance_days || 30);

  // pre-select from "Find Doctors": /patient/book?doctor=3
  useEffect(() => {
    const id = params.get('doctor');
    if (!id) return;
    api.get(`/doctors/${id}`).then(({ data }) => {
      setDept({ department_id: data.department_id, department_name: data.department_name, icon: data.icon });
      pickDoctor(data);
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pickDoctor = (d) => {
    setDoctor(d);
    setSlot('');
    setError('');
    // first day (from today) on which this doctor works
    let first = today;
    for (let i = 0; i < 30; i += 1) {
      const c = addDays(today, i);
      if (d.available_days.includes(weekday(c))) { first = c; break; }
    }
    setDate(first);
    setStep(3);
  };

  // quick date chips: next 7 working days of the chosen doctor
  const chips = useMemo(() => {
    if (!doctor) return [];
    const out = [];
    for (let i = 0; i < 30 && out.length < 7; i += 1) {
      const c = addDays(today, i);
      if (c <= maxDate && doctor.available_days.includes(weekday(c))) out.push(c);
    }
    return out;
  }, [doctor, today, maxDate]);

  const grouped = useMemo(() => {
    const g = { Morning: [], Afternoon: [], Evening: [] };
    (slots.data?.slots || []).forEach((s) => {
      const h = Number(s.time.slice(0, 2));
      g[h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : 'Evening'].push(s);
    });
    return g;
  }, [slots.data]);

  const confirm = async () => {
    setError('');
    setBusy(true);
    try {
      const { data } = await api.post('/appointments', {
        doctor_id: doctor.doctor_id,
        appointment_date: date,
        appointment_time: slot,
        reason: reason || undefined,
        patient_id: staff ? patient?.patient_id : undefined,
      });
      toast.success(`Appointment confirmed – token ${data.token_number}`);
      navigate(`${base}/confirmation/${data.appointment_id}`, { replace: true });
    } catch (err) {
      setError(errMsg(err));
      if (err.response?.status === 409) { slots.reload(); setSlot(''); setStep(3); }
    } finally {
      setBusy(false);
    }
  };

  const goStep = (n) => { if (n < step) setStep(n); };

  return (
    <>
      <PageHeader title="Book Appointment" subtitle="Doctor selection & appointment booking" />
      <div className="card-soft">
        <div className="row g-0">
          <div className="col-md-3 border-end">
            <ol className="stepper">
              {STEPS.map((label, i) => {
                const n = i + 1;
                return (
                  <li key={label} className={step === n ? 'active' : step > n ? 'done' : ''} onClick={() => goStep(n)}>
                    <span className="dot">{step > n ? <i className="bi bi-check-lg" /> : n}</span>
                    <span>{label}</span>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="col-md-9 p-3 p-md-4">
            <ErrorAlert error={error} />

            {/* ---------- 1. Department ---------- */}
            {step === 1 && (
              <>
                <h2 className="h5 fw-bold">Select Department</h2>
                <p className="text-muted-sh">Choose a department to find the right doctor</p>
                {depts.loading ? <Loader /> : (
                  <div className="row g-3">
                    {(depts.data || []).map((d) => (
                      <div className="col-6 col-lg-4" key={d.department_id}>
                        <button className={`dept-card ${dept?.department_id === d.department_id ? 'selected' : ''}`}
                          onClick={() => { setDept(d); setDoctor(null); setSearch(''); setStep(2); }}>
                          <div className="dept-icon">{d.icon}</div>
                          <div className="fw-600">{d.department_name}</div>
                          <div className="small text-muted-sh">{d.doctor_count} doctor{d.doctor_count === 1 ? '' : 's'}</div>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <div className="alert alert-info mt-4 mb-0 py-2 small"><i className="bi bi-info-circle me-2" />Please select a department to view available doctors.</div>
              </>
            )}

            {/* ---------- 2. Doctor ---------- */}
            {step === 2 && dept && (
              <>
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                  <div>
                    <h2 className="h5 fw-bold mb-0">{dept.icon} {dept.department_name} – Select Doctor</h2>
                    <div className="text-muted-sh small">Pick a doctor to see available dates</div>
                  </div>
                  <input className="form-control" style={{ maxWidth: 240 }} placeholder="Search doctor…" value={search} onChange={(e) => setSearch(e.target.value)} />
                </div>
                {doctors.loading ? <Loader /> : !doctors.data?.length ? (
                  <div className="text-center text-muted-sh py-4">No doctors found.</div>
                ) : (
                  <div className="row g-3">
                    {doctors.data.map((d) => (
                      <div className="col-md-6" key={d.doctor_id}>
                        <DoctorCard doctor={d} onSelect={pickDoctor} onProfile={setProfile} selected={doctor?.doctor_id === d.doctor_id} />
                      </div>
                    ))}
                  </div>
                )}
                <button className="btn btn-outline-secondary mt-4" onClick={() => setStep(1)}><i className="bi bi-arrow-left me-1" />Back</button>
              </>
            )}

            {/* ---------- 3. Date & Time ---------- */}
            {step === 3 && doctor && (
              <>
                <div className="d-flex align-items-center gap-3 mb-3">
                  <Avatar name={doctor.name} size={48} />
                  <div><div className="fw-bold">{doctor.name}</div><div className="small text-muted-sh">{doctor.specialization} · {doctor.department_name}</div></div>
                </div>
                <h2 className="h5 fw-bold">Select Date &amp; Time</h2>
                <div className="d-flex flex-wrap gap-2 mb-3">
                  {chips.map((c) => (
                    <button key={c} className={`btn btn-sm ${date === c ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => { setDate(c); setSlot(''); }}>
                      {c === today ? 'Today' : weekday(c).slice(0, 3)}<br /><span className="small">{fmtDate(c).slice(0, -5)}</span>
                    </button>
                  ))}
                </div>
                <div className="row g-2 align-items-center mb-3">
                  <div className="col-auto"><label className="col-form-label">Or pick a date:</label></div>
                  <div className="col-auto">
                    <input type="date" className="form-control" min={today} max={maxDate} value={date} onChange={(e) => { setDate(e.target.value); setSlot(''); }} />
                  </div>
                  {date && <div className="col-auto text-muted-sh small">{weekday(date)}</div>}
                </div>

                {slots.loading ? <Loader text="Checking availability…" /> : slots.error ? <ErrorAlert error={slots.error} onRetry={slots.reload} /> : slots.data?.message ? (
                  <div className="alert alert-warning py-2">{slots.data.message} Available days: {doctor.available_days.join(', ')}.</div>
                ) : (
                  Object.entries(grouped).filter(([, list]) => list.length).map(([label, list]) => (
                    <div key={label} className="mb-3">
                      <div className="fw-600 small text-muted-sh mb-2">{label}</div>
                      <div className="d-flex flex-wrap gap-2">
                        {list.map((s) => (
                          <button key={s.time} disabled={!s.available}
                            className={`btn btn-sm slot-btn ${slot === s.time ? 'btn-primary' : 'btn-outline-primary'} ${s.booked ? 'booked' : ''}`}
                            title={s.booked ? 'Already booked' : s.past ? 'Time passed' : 'Available'}
                            onClick={() => setSlot(s.time)}>
                            {fmtTime(s.time)}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))
                )}
                <div className="d-flex justify-content-between mt-4">
                  <button className="btn btn-outline-secondary" onClick={() => setStep(2)}><i className="bi bi-arrow-left me-1" />Back</button>
                  <button className="btn btn-primary" disabled={!slot} onClick={() => setStep(4)}>Continue<i className="bi bi-arrow-right ms-1" /></button>
                </div>
              </>
            )}

            {/* ---------- 4. Confirm ---------- */}
            {step === 4 && doctor && (
              <>
                <h2 className="h5 fw-bold mb-3">Confirm Appointment</h2>
                <div className="border rounded-3 p-3 mb-3">
                  <div className="row g-2">
                    <div className="col-sm-6"><div className="small text-muted-sh">Doctor</div><div className="fw-600">{doctor.name} <span className="text-muted-sh fw-normal">({doctor.specialization})</span></div></div>
                    <div className="col-sm-6"><div className="small text-muted-sh">Department</div><div className="fw-600">{doctor.department_name}</div></div>
                    <div className="col-sm-6"><div className="small text-muted-sh">Date</div><div className="fw-600">{weekday(date)}, {fmtDate(date)}</div></div>
                    <div className="col-sm-6"><div className="small text-muted-sh">Time</div><div className="fw-600">{fmtTime(slot)}</div></div>
                  </div>
                </div>

                {staff && <PatientPicker patient={patient} onPick={setPatient} />}

                <label className="form-label">Reason for visit (optional)</label>
                <textarea className="form-control mb-3" rows={2} maxLength={255} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. chest discomfort, follow-up…" />
                <div className="alert alert-info py-2 small mb-3"><i className="bi bi-ticket-perforated me-2" />A queue token is generated automatically when the appointment is confirmed.</div>

                <div className="d-flex justify-content-between">
                  <button className="btn btn-outline-secondary" onClick={() => setStep(3)} disabled={busy}><i className="bi bi-arrow-left me-1" />Back</button>
                  <button className="btn btn-success fw-bold" onClick={confirm} disabled={busy || (staff && !patient)}>
                    {busy && <span className="spinner-border spinner-border-sm me-2" />}Confirm Appointment
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
      {profile && <DoctorProfileModal doctor={profile} onClose={() => setProfile(null)} onBook={(d) => { setProfile(null); pickDoctor(d); }} />}
    </>
  );
}

/** Receptionist: search & choose the patient the appointment is for */
function PatientPicker({ patient, onPick }) {
  const [q, setQ] = useState('');
  const results = useFetch('/patients', { q }, { enabled: q.trim().length >= 2 });

  if (patient) {
    return (
      <div className="border rounded-3 p-3 mb-3 d-flex align-items-center justify-content-between">
        <div className="d-flex align-items-center gap-3"><Avatar name={patient.name} size={40} />
          <div><div className="fw-600">{patient.name}</div><div className="small text-muted-sh">{patient.phone || patient.email}</div></div></div>
        <button className="btn btn-sm btn-outline-secondary" onClick={() => onPick(null)}>Change</button>
      </div>
    );
  }
  return (
    <div className="mb-3">
      <label className="form-label">Patient *</label>
      <input className="form-control" placeholder="Search by name, phone or email…" value={q} onChange={(e) => setQ(e.target.value)} />
      {q.trim().length >= 2 && (
        <div className="list-group mt-2">
          {results.loading ? <div className="list-group-item small text-muted-sh">Searching…</div>
            : !results.data?.length ? <div className="list-group-item small text-muted-sh">No patient found. Register the patient first.</div>
              : results.data.map((p) => (
                <button key={p.patient_id} type="button" className="list-group-item list-group-item-action" onClick={() => onPick(p)}>
                  <span className="fw-600">{p.name}</span> <span className="small text-muted-sh">· {p.phone || '—'} · {p.email}</span>
                </button>
              ))}
        </div>
      )}
    </div>
  );
}
