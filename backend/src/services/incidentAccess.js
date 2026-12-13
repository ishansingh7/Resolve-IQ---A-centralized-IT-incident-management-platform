export function scopeFor(user) {
  if (user.role === 'administrator') return {};
  return user.role === 'engineer' ? { assignee: user._id } : { reporter: user._id };
}

export function actionsFor(user, incident) {
  const allowed = [];
  const administrator = user.role === 'administrator';
  const assignedEngineer = user.role === 'engineer' && String(incident.assignee?._id ?? incident.assignee) === String(user._id);
  const reporter = user.role === 'employee' && String(incident.reporter?._id ?? incident.reporter) === String(user._id);
  if ((administrator || assignedEngineer) && incident.assignee && ['Open', 'Reopened'].includes(incident.status)) allowed.push('In Progress');
  if ((administrator || assignedEngineer) && incident.status === 'In Progress') allowed.push('Resolved');
  if (administrator || reporter) {
    if (incident.status === 'Resolved') allowed.push('Closed', 'Reopened');
    if (incident.status === 'Closed') allowed.push('Reopened');
  }
  return allowed;
}
