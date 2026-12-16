import { Link, useParams } from 'react-router-dom';
import useFetch from '../../utils/useFetch';
import ScheduleManager from '../shared/ScheduleManager';

export default function DoctorSchedule() {
  const { doctorId } = useParams();
  const doc = useFetch(`/doctors/${doctorId}`);
  return (
    <>
      <Link to="/admin/users" className="text-decoration-none d-inline-block mb-2"><i className="bi bi-arrow-left me-1" />Back to users</Link>
      <ScheduleManager key={doctorId} doctorId={Number(doctorId)} title={`Schedule – ${doc.data?.name || 'Doctor'}`} subtitle="Manage this doctor's weekly availability" />
    </>
  );
}
