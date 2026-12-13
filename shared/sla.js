export const POLICIES = Object.freeze([
  Object.freeze({ priority: 'Low', minimum: 1, hours: 72 }),
  Object.freeze({ priority: 'Medium', minimum: 5, hours: 24 }),
  Object.freeze({ priority: 'High', minimum: 10, hours: 8 }),
  Object.freeze({ priority: 'Critical', minimum: 17, hours: 2 }),
]);

const HOUR = 3_600_000;

export function priorityFor(impact, urgency, policies = POLICIES) {
  if (![impact, urgency].every(value => Number.isInteger(value) && value >= 1 && value <= 5)) {
    throw new RangeError('Impact and urgency must each be an integer from 1 to 5.');
  }
  const score = impact * urgency;
  const { priority, hours } = policies.findLast(policy => score >= policy.minimum);
  return { score, priority, hours };
}

export function deadlineFor(start, hours) {
  return new Date(new Date(start).getTime() + hours * HOUR);
}

export function slaStatus(incident, now = Date.now()) {
  const due = new Date(incident.slaDeadline).getTime();
  if (incident.resolvedAt) return new Date(incident.resolvedAt).getTime() <= due ? 'Met' : 'Breached';
  const remaining = due - now;
  if (remaining <= 0) return 'Breached';
  return remaining <= incident.slaHours * HOUR * 0.25 ? 'At Risk' : 'On Track';
}
