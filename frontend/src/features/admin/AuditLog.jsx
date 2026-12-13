import { useState } from 'react';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { displayDate } from '../incidents/IncidentList.jsx';
import { useApiData } from '../../hooks/useApiData.js';
import ResourceState from '../workspace/ResourceState.jsx';

export default function AuditLog({ onOpenIncident }) {
  const { data, error, loading, reload } = useApiData('/admin/audit');
  const [type, setType] = useState('');
  const rows = data?.filter(entry => !type || entry.type === type);

  return <section className="surface" aria-label="Recent audit events">
    <div className="filters">
      <div className="select-filters"><select aria-label="Audit event type" value={type} onChange={event => setType(event.target.value)}>
        <option value="">All event types</option><option>Incident</option><option>Account</option><option>SLA policy</option>
      </select></div>
      <button className="secondary" onClick={reload}><RefreshCw size={16} /> Refresh</button>
    </div>
    {(loading || error) && <div className="surface-padding"><ResourceState {...{ error, loading, reload }} label="audit events" /></div>}
    {rows?.length > 0 && <ol className="audit-list">{rows.map(({ _id, targetId, type, subject, actor, action, at }) => <li key={_id}>
      <div><strong>{subject}</strong><p>{action}</p><small>{type} · {actor?.name ?? 'Unknown account'}</small></div>
      <time dateTime={at}>{displayDate(at)}</time>
      {type === 'Incident' && <button className="icon-button" aria-label={`Open ${subject}`} onClick={() => onOpenIncident(String(targetId))}><ArrowRight size={17} /></button>}
    </li>)}</ol>}
    {rows?.length === 0 && <p className="surface-padding muted">No matching audit events.</p>}
  </section>;
}
