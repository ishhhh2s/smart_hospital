import { Link, useParams } from 'react-router-dom';
import useFetch from '../../utils/useFetch';
import { fmtDate, fmtTime } from '../../utils/format';
import { ErrorAlert, Loader } from '../../components/ui';

async function downloadSlip(a, hospital) {
  const { jsPDF } = await import('jspdf'); // loaded only when the button is clicked
  const doc = new jsPDF({ unit: 'mm', format: 'a5' });
  const W = 148;

  doc.setFillColor(11, 42, 91);
  doc.rect(0, 0, W, 34, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text(hospital.toUpperCase(), W / 2, 15, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text('Appointment Slip', W / 2, 24, { align: 'center' });

  doc.setTextColor(30, 158, 87);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('YOUR TOKEN NUMBER', W / 2, 50, { align: 'center' });
  doc.setFontSize(48);
  doc.text(String(a.token_number), W / 2, 72, { align: 'center' });

  const rows = [
    ['Patient', a.patient_name],
    ['Doctor', `${a.doctor_name} (${a.specialization})`],
    ['Department', a.department_name],
    ['Date', fmtDate(a.appointment_date)],
    ['Time', fmtTime(a.appointment_time)],
    ['Status', a.status.toUpperCase()],
    ['Appointment ID', `#${a.appointment_id}`],
  ];
  let y = 90;
  doc.setFontSize(11);
  rows.forEach(([k, v]) => {
    doc.setTextColor(110, 122, 148);
    doc.setFont('helvetica', 'normal');
    doc.text(k, 16, y);
    doc.setTextColor(28, 43, 69);
    doc.setFont('helvetica', 'bold');
    doc.text(String(v), 60, y);
    doc.setDrawColor(228, 234, 244);
    doc.line(16, y + 3, W - 16, y + 3);
    y += 11;
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(110, 122, 148);
  doc.text('Please arrive 15 minutes early and keep this slip with you.', W / 2, y + 8, { align: 'center' });
  doc.text('You will be notified when your token is close to being called.', W / 2, y + 14, { align: 'center' });
  doc.save(`appointment-slip-token-${a.token_number}.pdf`);
}

export default function Confirmation({ base }) {
  const { id } = useParams();
  const appt = useFetch(`/appointments/${id}`);
  const cfg = useFetch('/settings/public');

  if (appt.loading) return <Loader />;
  if (appt.error) return <ErrorAlert error={appt.error} onRetry={appt.reload} />;
  const a = appt.data;
  const hospital = cfg.data?.hospital_name || 'Smart Hospital';

  return (
    <div className="card-soft mx-auto p-4 p-md-5 text-center" style={{ maxWidth: 560 }}>
      <span className="confirm-check mb-3"><i className="bi bi-check-lg" /></span>
      <h1 className="h3 fw-bold">Appointment Confirmed!</h1>
      <p className="text-muted-sh">The appointment has been successfully booked.</p>

      <div className="border rounded-3 p-3 text-start my-4">
        {[
          ['Patient', a.patient_name],
          ['Doctor', <><strong>{a.doctor_name}</strong> ({a.specialization})</>],
          ['Date', fmtDate(a.appointment_date)],
          ['Time', fmtTime(a.appointment_time)],
          ['Hospital', hospital],
          ['Token Number', <span className="fw-bold text-success fs-5">{a.token_number}</span>],
        ].map(([k, v]) => (
          <div className="d-flex justify-content-between py-2 border-bottom" key={k}>
            <span className="text-muted-sh">{k}</span><span>{v}</span>
          </div>
        ))}
      </div>

      <div className="d-flex gap-2 justify-content-center flex-wrap">
        <button className="btn btn-outline-primary px-4" onClick={() => downloadSlip(a, hospital)}><i className="bi bi-file-earmark-arrow-down me-2" />Download Slip</button>
        <Link to={base} className="btn btn-primary px-4">Go to Dashboard</Link>
        {base === '/patient' && <Link to="/patient/queue" className="btn btn-outline-secondary px-4">Queue Status</Link>}
      </div>
      <p className="small text-muted-sh mt-4 mb-0">
        A confirmation has been added to the patient&apos;s notifications (and e-mailed when e-mail is enabled). Please arrive 15 minutes before your time.
      </p>
    </div>
  );
}
