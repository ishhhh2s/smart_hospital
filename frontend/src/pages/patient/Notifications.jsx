import { useOutletContext } from 'react-router-dom';
import api, { errMsg } from '../../api/client';
import useFetch from '../../utils/useFetch';
import { useToast } from '../../context/ToastContext';
import { timeAgo } from '../../utils/format';
import { EmptyState, ErrorAlert, Loader, PageHeader } from '../../components/ui';

const ICON = { appointment: 'bi-calendar-check text-primary', queue: 'bi-people-fill text-success', record: 'bi-file-earmark-medical text-info', system: 'bi-info-circle text-secondary' };

export default function Notifications() {
  const { refreshUnread } = useOutletContext();
  const toast = useToast();
  const { data, loading, error, reload } = useFetch('/notifications', undefined, { interval: 15000 });

  const after = () => { reload(); refreshUnread(); };
  const markRead = async (n) => { if (n.status === 'unread') { await api.patch(`/notifications/${n.notification_id}/read`).catch(() => {}); after(); } };
  const markAll = async () => { try { await api.patch('/notifications/read-all'); after(); } catch (e) { toast.error(errMsg(e)); } };
  const remove = async (e, n) => { e.stopPropagation(); await api.delete(`/notifications/${n.notification_id}`).catch(() => {}); after(); };
  const unread = (data || []).filter((n) => n.status === 'unread').length;

  return (
    <>
      <PageHeader title="Notifications" subtitle={unread ? `${unread} unread` : 'You are all caught up'}>
        {unread > 0 && <button className="btn btn-outline-primary" onClick={markAll}><i className="bi bi-check2-all me-2" />Mark all as read</button>}
      </PageHeader>
      <ErrorAlert error={error} onRetry={reload} />
      {loading && !data ? <Loader /> : !data?.length ? (
        <div className="card-soft"><EmptyState icon="bi-bell-slash" title="No notifications" /></div>
      ) : (
        <div className="card-soft">
          {data.map((n) => (
            <div key={n.notification_id} role="button" tabIndex={0} onClick={() => markRead(n)} onKeyDown={(e) => e.key === 'Enter' && markRead(n)}
              className={`d-flex gap-3 p-3 border-bottom align-items-start ${n.status === 'unread' ? 'notif-unread' : ''}`} style={{ cursor: 'pointer' }}>
              <i className={`bi ${ICON[n.type] || ICON.system} fs-4`} />
              <div className="flex-grow-1"><div className={n.status === 'unread' ? 'fw-600' : ''}>{n.message}</div><div className="small text-muted-sh">{timeAgo(n.created_at)}</div></div>
              <button className="btn btn-sm btn-link text-muted-sh" onClick={(e) => remove(e, n)} aria-label="Delete"><i className="bi bi-x-lg" /></button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
