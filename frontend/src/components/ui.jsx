import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { cap, initials } from '../utils/format';

export function Loader({ text = 'Loading…' }) {
  return (
    <div className="d-flex align-items-center justify-content-center gap-2 py-5 text-muted-sh">
      <div className="spinner-border spinner-border-sm" role="status" />
      <span>{text}</span>
    </div>
  );
}

export function ErrorAlert({ error, onRetry }) {
  if (!error) return null;
  return (
    <div className="alert alert-danger d-flex align-items-center justify-content-between" role="alert">
      <span><i className="bi bi-exclamation-triangle me-2" />{error}</span>
      {onRetry && <button className="btn btn-sm btn-outline-danger" onClick={onRetry}>Retry</button>}
    </div>
  );
}

export function EmptyState({ icon = 'bi-inbox', title, children }) {
  return (
    <div className="text-center text-muted-sh py-5">
      <i className={`bi ${icon} fs-1 d-block mb-2 opacity-50`} />
      <div className="fw-600">{title}</div>
      {children && <div className="small mt-1">{children}</div>}
    </div>
  );
}

const STATUS_STYLE = {
  confirmed: 'bg-primary-subtle text-primary-emphasis',
  completed: 'bg-success-subtle text-success-emphasis',
  cancelled: 'bg-danger-subtle text-danger-emphasis',
  no_show: 'bg-warning-subtle text-warning-emphasis',
  waiting: 'bg-primary-subtle text-primary-emphasis',
  in_consultation: 'bg-success-subtle text-success-emphasis',
  skipped: 'bg-warning-subtle text-warning-emphasis',
  active: 'bg-success-subtle text-success-emphasis',
  inactive: 'bg-secondary-subtle text-secondary-emphasis',
};
const STATUS_LABEL = { in_consultation: 'In Consultation', no_show: 'No-show' };

export function StatusBadge({ status }) {
  return <span className={`badge rounded-pill px-3 py-2 fw-600 ${STATUS_STYLE[status] || 'bg-light text-dark'}`}>{STATUS_LABEL[status] || cap(status)}</span>;
}

const COLORS = ['#1a73e8', '#1e9e57', '#7c4dff', '#f28c1a', '#d6336c', '#0b8a9b', '#5c6bc0'];
export function Avatar({ name, size = 44 }) {
  const color = COLORS[[...(name || '?')].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  return <span className="avatar" style={{ width: size, height: size, background: color, fontSize: size * 0.38 }}>{initials(name) || '?'}</span>;
}

export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
      <div>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-sub">{subtitle}</p>}
      </div>
      <div className="d-flex gap-2 flex-wrap">{children}</div>
    </div>
  );
}

export function StatCard({ color = 'blue', icon, label, value, link, linkText, iconColor }) {
  return (
    <div className={`stat-card stat-${color}`}>
      <div className="stat-label">
        <span className="stat-icon" style={iconColor ? { color: iconColor } : undefined}><i className={`bi ${icon}`} /></span>
        {label}
      </div>
      <div className="stat-value">{value}</div>
      {link && <Link to={link}>{linkText}</Link>}
    </div>
  );
}

export function Modal({ title, onClose, children, footer, size }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop-sh" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal-panel ${size === 'lg' ? 'lg' : ''}`} role="dialog" aria-modal="true">
        <div className="d-flex align-items-center justify-content-between p-3 border-bottom">
          <h2 className="h5 m-0">{title}</h2>
          <button className="btn-close" onClick={onClose} aria-label="Close" />
        </div>
        <div className="p-3">{children}</div>
        {footer && <div className="p-3 border-top d-flex justify-content-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmModal({ title, message, confirmText = 'Confirm', danger, busy, onConfirm, onClose }) {
  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={(
        <>
          <button className="btn btn-outline-secondary" onClick={onClose} disabled={busy}>Cancel</button>
          <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm} disabled={busy}>
            {busy && <span className="spinner-border spinner-border-sm me-2" />}{confirmText}
          </button>
        </>
      )}
    >
      <p className="mb-0">{message}</p>
    </Modal>
  );
}

export function Brand({ light = true }) {
  return (
    <span className="d-inline-flex align-items-center gap-2">
      <span style={{ fontSize: '1.9rem', lineHeight: 1 }}>💙</span>
      <span className={`fw-bold lh-1 ${light ? 'text-white' : ''}`}>
        SMART HOSPITAL
        <small className="d-block fw-normal" style={{ fontSize: '.62rem', letterSpacing: '.08em', opacity: 0.8 }}>APPOINTMENT & QUEUE</small>
      </span>
    </span>
  );
}
