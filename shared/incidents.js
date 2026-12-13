export const WORKLOAD_POINTS = Object.freeze({ Low: 1, Medium: 2, High: 3, Critical: 5 });
export const STATUSES = ['Open', 'In Progress', 'Resolved', 'Closed', 'Reopened'];
export const CATEGORIES = ['Hardware', 'Software', 'Network', 'Access', 'Other'];

export function incidentNumber(id) {
  return `INC-${id.slice(-8).toUpperCase()}`;
}
