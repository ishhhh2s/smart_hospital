import { Brand } from '../../components/ui';

/** Two-column card used by Login / Register / Forgot password */
export default function AuthShell({ title, subtitle, children, wide }) {
  return (
    <div className="auth-wrap">
      <div className="auth-card" style={wide ? { maxWidth: 1040 } : undefined}>
        <div className="auth-hero">
          <Brand />
          <h2 className="mt-4 mb-2 fw-bold">Skip the waiting room crowd.</h2>
          <p className="opacity-75 mb-0">Book appointments, get a live queue token and track your turn in real time.</p>
          <ul>
            <li><i className="bi bi-calendar2-check" /> Instant appointment booking with no clashes</li>
            <li><i className="bi bi-people" /> Live queue status &amp; estimated waiting time</li>
            <li><i className="bi bi-file-earmark-medical" /> Digital medical records, always with you</li>
            <li><i className="bi bi-bell" /> Notifications when your token is near</li>
          </ul>
        </div>
        <div className="auth-form">
          <div className="d-md-none mb-3 text-primary"><Brand light={false} /></div>
          <h1 className="h3 fw-bold mb-1">{title}</h1>
          <p className="text-muted-sh mb-4">{subtitle}</p>
          {children}
        </div>
      </div>
    </div>
  );
}
