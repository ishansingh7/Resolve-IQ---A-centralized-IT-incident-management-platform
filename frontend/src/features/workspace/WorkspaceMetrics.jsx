import { CATEGORIES, STATUSES, WORKLOAD_POINTS } from '@resolveiq/shared/incidents';
import { POLICIES, slaStatus } from '@resolveiq/shared/sla';
import { CircleCheck, Clock3, Gauge, Hourglass, Inbox, Ticket, TriangleAlert } from 'lucide-react';
import { Badge } from '../incidents/IncidentList.jsx';
import { useApiData } from '../../hooks/useApiData.js';
import ResourceState from './ResourceState.jsx';

export const isCompleted = incident => ['Resolved', 'Closed'].includes(incident.status);
export const isOverdue = (incident, now) => !isCompleted(incident) && new Date(incident.slaDeadline).getTime() <= now;

function StatCards({ stats, unavailable }) {
  return <section className="summary-grid" aria-label="Dashboard summary">
    {stats.map(([label, value, tone, Icon]) => <article className="stat-card" key={label}>
      <span className={`stat-icon ${tone}`}><Icon size={20} /></span><div><p>{label}</p><strong>{unavailable ? '—' : value}</strong></div>
    </article>)}
  </section>;
}

export function WorkspaceSummary({ role, incidents, now, unavailable }) {
  const open = incidents.filter(incident => !isCompleted(incident));
  const completed = incidents.length - open.length;
  const overdue = open.filter(incident => isOverdue(incident, now)).length;
  const active = incidents.filter(incident => incident.status === 'In Progress').length;
  const stats = {
    employee: [
      ['Open reports', open.length, 'blue', Ticket], ['In progress', active, 'blue', Hourglass],
      ['Awaiting confirmation', incidents.filter(incident => incident.status === 'Resolved').length, 'amber', Clock3],
      ['Closed reports', incidents.filter(incident => incident.status === 'Closed').length, 'green', CircleCheck],
    ],
    engineer: [
      ['Pending tasks', open.length, 'blue', Inbox], ['In investigation', active, 'blue', Hourglass],
      ['Overdue tasks', overdue, 'red', Clock3], ['Completed tasks', completed, 'green', CircleCheck],
    ],
    administrator: [
      ['Open incidents', open.length, 'blue', Ticket], ['Open critical', open.filter(incident => incident.priority === 'Critical').length, 'red', TriangleAlert],
      ['Overdue', overdue, 'red', Clock3], ['Unassigned', open.filter(incident => !incident.assignee).length, 'amber', Inbox],
    ],
  };
  return <StatCards stats={stats[role]} unavailable={unavailable} />;
}

export function EngineerPerformance({ incidents, now, unavailable }) {
  const complete = incidents.filter(isCompleted);
  const slaMet = complete.filter(incident => slaStatus(incident, now) === 'Met').length;
  const average = complete.reduce((sum, incident) => sum + (new Date(incident.resolvedAt) - new Date(incident.createdAt)), 0) / complete.length;
  const stats = [
    ['Completed tasks', complete.length, 'green', CircleCheck], ['Resolved within SLA', slaMet, 'blue', Clock3],
    ['SLA attainment', complete.length ? `${Math.round(slaMet * 100 / complete.length)}%` : '—', 'blue', Gauge],
    ['Average time to resolve', complete.length ? `${(average / 3_600_000).toFixed(1)}h` : '—', 'amber', Hourglass],
  ];
  return <StatCards stats={stats} unavailable={unavailable} />;
}

function Breakdown({ title, labels, incidents, field }) {
  return <section className="surface settings-card breakdown"><h2>{title}</h2><dl>{labels.map(label => {
    const count = incidents.filter(incident => incident[field] === label).length;
    return <div key={label}><dt>{label}</dt><dd><meter aria-label={`${label} incidents`} min="0" max={incidents.length || 1} value={count} /> <strong>{count}</strong></dd></div>;
  })}</dl></section>;
}

export function OrganizationAnalytics({ incidents }) {
  return <div className="analytics-grid">
    <Breakdown title="Incident status" labels={STATUSES} field="status" incidents={incidents} />
    <Breakdown title="Priority distribution" labels={POLICIES.map(policy => policy.priority)} field="priority" incidents={incidents} />
    <Breakdown title="Incident categories" labels={CATEGORIES} field="category" incidents={incidents} />
  </div>;
}

export function EngineerWorkload({ incidents, now }) {
  const { data, error, loading, reload } = useApiData('/admin/users');
  const rows = new Map(data?.filter(user => user.role === 'engineer').map(user => [user._id, { ...user, points: 0, pending: 0, overdue: 0, completed: 0 }]));
  for (const incident of incidents) {
    if (!incident.assignee) continue;
    const { _id, name } = incident.assignee;
    if (!rows.has(_id)) rows.set(_id, { _id, name, active: false, points: 0, pending: 0, overdue: 0, completed: 0 });
    const row = rows.get(_id);
    if (isCompleted(incident)) row.completed++;
    else {
      row.pending++;
      row.points += WORKLOAD_POINTS[incident.priority];
    }
    if (isOverdue(incident, now)) row.overdue++;
  }
  const sorted = [...rows.values()].sort((a, b) => b.points - a.points || b.pending - a.pending || a.name.localeCompare(b.name));

  return <section className="surface" aria-label="Engineer workload">
    {(loading || error) && <div className="surface-padding"><ResourceState {...{ error, loading, reload }} label="engineers" /></div>}
    {data && (sorted.length ? <div className="table-wrap"><table className="workspace-table" role="table">
      <thead><tr><th scope="col">Engineer</th><th scope="col">Points</th><th scope="col">Pending</th><th scope="col">Overdue</th><th scope="col">Completed</th></tr></thead>
      <tbody role="rowgroup">{sorted.map(row => <tr role="row" key={row._id}>
        <td role="cell"><strong>{row.name}</strong>{!row.active && <small><Badge value="Unavailable" /></small>}</td>
        <td role="cell" data-label="Points">{row.points}</td><td role="cell" data-label="Pending">{row.pending}</td><td role="cell" data-label="Overdue">{row.overdue}</td><td role="cell" data-label="Completed">{row.completed}</td>
      </tr>)}</tbody>
    </table></div> : <p className="surface-padding muted">No IT engineers yet.</p>)}
  </section>;
}
