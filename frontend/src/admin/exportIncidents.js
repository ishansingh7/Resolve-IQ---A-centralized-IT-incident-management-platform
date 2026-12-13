import { incidentNumber } from '@resolveiq/shared/incidents';
import { slaStatus } from '@resolveiq/shared/sla';

function csvField(value) {
  const text = String(value ?? '');
  const escaped = /^[\t\r\n]|^\s*[=+@-]/.test(text) ? `'${text}` : text;
  return `"${escaped.replaceAll('"', '""')}"`;
}

export function exportIncidents(incidents, now) {
  const rows = [
    ['Incident', 'Title', 'Category', 'Priority', 'Status', 'SLA', 'SLA deadline (UTC)', 'Assignee', 'Reporter'],
    ...incidents.map(incident => [incidentNumber(incident._id), incident.title, incident.category, incident.priority,
      incident.status, slaStatus(incident, now), incident.slaDeadline, incident.assignee?.name, incident.reporter?.name]),
  ];
  const csv = rows.map(row => row.map(csvField).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.download = `resolveiq-incidents-${new Date(now).toISOString().slice(0, 10)}.csv`;
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
