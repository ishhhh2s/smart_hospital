import { Avatar, Modal } from './ui';

const DAY_SHORT = { Monday: 'Mon', Tuesday: 'Tue', Wednesday: 'Wed', Thursday: 'Thu', Friday: 'Fri', Saturday: 'Sat', Sunday: 'Sun' };

export function DoctorCard({ doctor, onSelect, onProfile, selectLabel = 'Select', selected }) {
  return (
    <div className={`card-soft p-3 h-100 d-flex flex-column ${selected ? 'border-primary' : ''}`}>
      <div className="d-flex gap-3">
        <Avatar name={doctor.name} size={56} />
        <div className="min-w-0">
          <div className="fw-bold">{doctor.name}</div>
          <div className="text-primary small fw-600">{doctor.specialization}</div>
          <div className="small text-muted-sh">{doctor.icon} {doctor.department_name}</div>
        </div>
      </div>
      <div className="small text-muted-sh mt-3 flex-grow-1">
        <div><i className="bi bi-mortarboard me-2" />{doctor.qualification || '—'}</div>
        <div><i className="bi bi-award me-2" />{doctor.experience_years} yrs experience</div>
        <div className="mt-2 d-flex flex-wrap gap-1">
          {doctor.available_days?.length
            ? doctor.available_days.map((d) => <span key={d} className="badge bg-success-subtle text-success-emphasis">{DAY_SHORT[d]}</span>)
            : <span className="badge bg-secondary-subtle text-secondary-emphasis">No schedule yet</span>}
        </div>
      </div>
      <div className="d-flex gap-2 mt-3">
        {onProfile && <button className="btn btn-outline-secondary btn-sm flex-fill" onClick={() => onProfile(doctor)}>View profile</button>}
        {onSelect && <button className="btn btn-primary btn-sm flex-fill" onClick={() => onSelect(doctor)} disabled={!doctor.available_days?.length}>{selectLabel}</button>}
      </div>
    </div>
  );
}

export function DoctorProfileModal({ doctor, onClose, onBook }) {
  return (
    <Modal
      title="Doctor profile"
      onClose={onClose}
      footer={(
        <>
          <button className="btn btn-outline-secondary" onClick={onClose}>Close</button>
          {onBook && <button className="btn btn-primary" onClick={() => onBook(doctor)} disabled={!doctor.available_days?.length}>Book appointment</button>}
        </>
      )}
    >
      <div className="d-flex gap-3 align-items-center mb-3">
        <Avatar name={doctor.name} size={72} />
        <div>
          <h3 className="h5 mb-0">{doctor.name}</h3>
          <div className="text-primary fw-600">{doctor.specialization}</div>
          <div className="small text-muted-sh">{doctor.icon} {doctor.department_name}</div>
        </div>
      </div>
      <div className="row g-2 mb-3 small">
        <div className="col-sm-6"><i className="bi bi-mortarboard me-2" />{doctor.qualification || '—'}</div>
        <div className="col-sm-6"><i className="bi bi-award me-2" />{doctor.experience_years} years experience</div>
      </div>
      {doctor.bio && <p>{doctor.bio}</p>}
      <h4 className="h6 mt-3">Weekly schedule</h4>
      {doctor.schedule?.length ? (
        <table className="table table-sm mb-0">
          <tbody>
            {doctor.schedule.map((s) => (
              <tr key={s.schedule_id}><td className="fw-600">{s.day}</td><td>{s.start_time} – {s.end_time}</td></tr>
            ))}
          </tbody>
        </table>
      ) : <div className="text-muted-sh small">No schedule published yet.</div>}
    </Modal>
  );
}
