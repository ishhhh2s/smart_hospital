import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useFetch from '../../utils/useFetch';
import { DoctorCard, DoctorProfileModal } from '../../components/DoctorCard';
import { EmptyState, ErrorAlert, Loader, PageHeader } from '../../components/ui';

export default function FindDoctors() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [dept, setDept] = useState('');
  const [profile, setProfile] = useState(null);
  const depts = useFetch('/departments');
  const doctors = useFetch('/doctors', { q: q || undefined, department_id: dept || undefined });
  const book = (d) => navigate(`/patient/book?doctor=${d.doctor_id}`);

  return (
    <>
      <PageHeader title="Find Doctors" subtitle="Search by name, specialization or department" />
      <div className="card-soft p-3 mb-3">
        <div className="row g-2">
          <div className="col-md-7"><input className="form-control" placeholder="Search doctor or specialization…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="col-md-5">
            <select className="form-select" value={dept} onChange={(e) => setDept(e.target.value)}>
              <option value="">All departments</option>
              {(depts.data || []).map((d) => <option key={d.department_id} value={d.department_id}>{d.icon} {d.department_name}</option>)}
            </select>
          </div>
        </div>
      </div>
      <ErrorAlert error={doctors.error} onRetry={doctors.reload} />
      {doctors.loading && !doctors.data ? <Loader /> : !doctors.data?.length ? (
        <div className="card-soft"><EmptyState icon="bi-search" title="No doctors match your search" /></div>
      ) : (
        <div className="row g-3">
          {doctors.data.map((d) => <div className="col-md-6 col-xl-4" key={d.doctor_id}><DoctorCard doctor={d} onProfile={setProfile} onSelect={book} selectLabel="Book" /></div>)}
        </div>
      )}
      {profile && <DoctorProfileModal doctor={profile} onClose={() => setProfile(null)} onBook={book} />}
    </>
  );
}
