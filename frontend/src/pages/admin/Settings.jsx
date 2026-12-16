import { useEffect, useState } from 'react';
import api, { errMsg } from '../../api/client';
import useFetch from '../../utils/useFetch';
import { useToast } from '../../context/ToastContext';
import { ErrorAlert, Loader, PageHeader } from '../../components/ui';

export default function Settings() {
  const toast = useToast();
  const { data, loading, error, reload } = useFetch('/settings');
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setF(data); }, [data]);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { await api.put('/settings', f); toast.success('Settings saved'); reload(); }
    catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };
  if (loading || !f) return <Loader />;
  const num = (k) => (e) => setF({ ...f, [k]: e.target.value });

  return (
    <>
      <PageHeader title="System Settings" subtitle="Global options that control booking and waiting-time estimates" />
      <ErrorAlert error={error} onRetry={reload} />
      <form className="card-soft p-3 p-md-4" style={{ maxWidth: 640 }} onSubmit={save}>
        <div className="mb-3"><label className="form-label">Hospital name</label><input className="form-control" value={f.hospital_name} onChange={(e) => setF({ ...f, hospital_name: e.target.value })} required /><div className="form-text">Printed on appointment slips.</div></div>
        <div className="mb-3"><label className="form-label">Appointment slot length (minutes)</label><input type="number" min="5" max="120" className="form-control" value={f.slot_duration_minutes} onChange={num('slot_duration_minutes')} required /><div className="form-text">Doctor schedules are split into slots of this length. Existing bookings are not changed.</div></div>
        <div className="mb-3"><label className="form-label">Average consultation time (minutes)</label><input type="number" min="1" max="120" className="form-control" value={f.avg_consultation_minutes} onChange={num('avg_consultation_minutes')} required /><div className="form-text">Used for the estimated waiting time until a doctor has completed 3 consultations for the day; after that the real average is used.</div></div>
        <div className="mb-4"><label className="form-label">Advance booking window (days)</label><input type="number" min="1" max="180" className="form-control" value={f.max_advance_days} onChange={num('max_advance_days')} required /></div>
        <button className="btn btn-primary" disabled={busy}>{busy && <span className="spinner-border spinner-border-sm me-2" />}Save settings</button>
      </form>
    </>
  );
}
