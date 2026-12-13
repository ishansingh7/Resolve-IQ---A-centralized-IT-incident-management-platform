import { useState } from 'react';
import { ArrowRight, Bell, ChevronLeft, ChevronRight, Inbox, Search } from 'lucide-react';
import { incidentNumber, STATUSES } from '@resolveiq/shared/incidents';
import { POLICIES, slaStatus } from '@resolveiq/shared/sla';
import { useApiData } from '../../hooks/useApiData.js';

const PER_PAGE = 10;
const SLA_STATES = ['On Track', 'At Risk', 'Breached', 'Met'];
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function displayDate(value) {
  return dateFormat.format(new Date(value));
}

export function Badge({ value }) {
  return <span className={`badge badge-${value.toLowerCase().replaceAll(' ', '-')}`}><i />{value}</span>;
}

export function SlaCell({ incident, now }) {
  const status = slaStatus(incident, now);
  const minutes = Math.max(0, Math.ceil((new Date(incident.slaDeadline).getTime() - now) / 60_000));
  const remaining = minutes > 59 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`;
  return <div className="sla-cell"><Badge value={status} />{!incident.resolvedAt && status !== 'Breached' && <small title={displayDate(incident.slaDeadline)}>{remaining} left</small>}</div>;
}

function filterSelect(label, value, options, onChange) {
  return <select aria-label={label} value={value} onChange={event => onChange(event.target.value)}>
    <option value="">{label}</option>{options.map(option => <option key={option}>{option}</option>)}
  </select>;
}

export function IncidentList({ incidents, now, loading, unavailable, title, scope, slaView, onOpen }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [serviceLevel, setServiceLevel] = useState('');
  const [page, setPage] = useState(1);
  const query = search.trim().toLowerCase();
  const filtered = incidents.filter(incident => {
    const matches = [incident.title, incidentNumber(incident._id), incident.category, incident.assignee?.name].some(field => field?.toLowerCase().includes(query));
    return matches && (!status || incident.status === status) && (!priority || incident.priority === priority) && (!serviceLevel || slaStatus(incident, now) === serviceLevel);
  });
  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const currentPage = Math.min(page, pages);
  const start = (currentPage - 1) * PER_PAGE;
  const rows = filtered.slice(start, start + PER_PAGE);

  return <section className="surface">
    <div className="queue-head"><h2>{title}</h2><p>{scope}</p></div>
    <div className="filters">
      <label className="search"><Search size={18} /><input aria-label="Search incidents" placeholder="Search incidents…" type="search" value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} /></label>
      <div className="select-filters">
        {filterSelect('All statuses', status, STATUSES, value => { setStatus(value); setPage(1); })}
        {filterSelect('All priorities', priority, POLICIES.map(policy => policy.priority), value => { setPriority(value); setPage(1); })}
        {slaView && filterSelect('All SLA states', serviceLevel, SLA_STATES, value => { setServiceLevel(value); setPage(1); })}
      </div>
    </div>
    <div className="table-wrap">
      <table role="table">
        <thead><tr><th scope="col">Incident</th><th scope="col">Priority</th><th scope="col">Status</th><th scope="col">SLA</th><th scope="col">Assignee</th><th scope="col" aria-label="Open incident" /></tr></thead>
        <tbody role="rowgroup">{rows.map(incident => <tr role="row" key={incident._id}>
          <td role="cell"><button className="incident-title" onClick={() => onOpen(incident._id)}>{incident.title}</button><small>{incidentNumber(incident._id)} <span>·</span> {incident.category}</small></td>
          <td role="cell" data-label="Priority"><Badge value={incident.priority} /></td><td role="cell" data-label="Status"><Badge value={incident.status} /></td>
          <td role="cell" data-label="SLA"><SlaCell incident={incident} now={now} /><time className="incident-deadline" dateTime={incident.slaDeadline}>{displayDate(incident.slaDeadline)}</time></td>
          <td role="cell" data-label="Assignee">{incident.assignee?.name ?? <span className="muted">Unassigned</span>}</td>
          <td role="cell"><button className="icon-button row-arrow" aria-label={`Open ${incident.title}`} onClick={() => onOpen(incident._id)}><ArrowRight size={17} /></button></td>
        </tr>)}</tbody>
      </table>
    </div>
    {!rows.length && <div className="empty" role="status"><span><Inbox size={23} /></span><strong>{loading ? 'Loading incidents…' : unavailable ? 'Incident list unavailable' : incidents.length ? 'No matching incidents' : 'No incidents yet'}</strong>
      {!loading && !unavailable && <p>{incidents.length ? 'Try changing your search or filters.' : 'Incidents you have access to will appear here.'}</p>}</div>}
    {!loading && !unavailable && <footer className="queue-footer"><span>{filtered.length ? `${start + 1}–${start + rows.length} of ${filtered.length} incidents` : '0 incidents'}</span>
      {pages > 1 && <div className="pager"><button className="icon-button" disabled={currentPage === 1} aria-label="Previous page" onClick={() => setPage(currentPage - 1)}><ChevronLeft size={18} /></button><span>Page {currentPage} of {pages}</span><button className="icon-button" disabled={currentPage === pages} aria-label="Next page" onClick={() => setPage(currentPage + 1)}><ChevronRight size={18} /></button></div>}
    </footer>}
  </section>;
}

export function Notifications({ onOpen }) {
  const { data: items, error, reload } = useApiData('/notifications', 30_000);

  return <section className="surface notifications" aria-label="Notifications">
    {error ? <div className="error retry" role="alert">{error}<button className="text-button" onClick={reload}>Retry</button></div> : items?.length ? items.map(item => <button className="notification" key={item._id} onClick={() => onOpen(item.incident, item.type)}>
      <span className="stat-icon blue"><Bell size={18} /></span><span><strong>{item.title}</strong><span>{item.action}</span></span><time dateTime={item.at}>{displayDate(item.at)}</time><ArrowRight size={17} />
    </button>) : <div className="empty" role="status"><span><Bell size={22} /></span><strong>{items ? 'No notifications yet' : 'Loading notifications…'}</strong></div>}
  </section>;
}
