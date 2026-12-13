import { useEffect, useState } from 'react';
import { Activity, ArrowRight, Clock3 } from 'lucide-react';
import { CATEGORIES, incidentNumber } from '@resolveiq/shared/incidents';
import { priorityFor } from '@resolveiq/shared/sla';
import { api } from '../../api/client.js';
import Panel from '../../components/Panel.jsx';
import { useApiData } from '../../hooks/useApiData.js';
import { IncidentDiscussion } from './IncidentDiscussion.jsx';
import { Badge, displayDate, SlaCell } from './IncidentList.jsx';

const LEVELS = ['Very low', 'Low', 'Moderate', 'High', 'Very high'];

export function IncidentForm({ onClose, onCreated }) {
  const [impact, setImpact] = useState(3);
  const [urgency, setUrgency] = useState(3);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { data: policies, error: policyError, reload } = useApiData('/sla-policies');
  const preview = policies && priorityFor(impact, urgency, policies);

  async function submit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setError('');
    setBusy(true);
    try {
      onCreated(await api.post('/incidents', { ...data, impact, urgency }));
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  }

  return <Panel title="Report an incident" onClose={onClose}>
    <form className="form-stack" onSubmit={submit}>
      <label>Incident title<input name="title" placeholder="e.g. VPN disconnects repeatedly" maxLength="120" required /></label>
      <label><span id="incident-category-label">Category</span><select aria-labelledby="incident-category-label" name="category" defaultValue="" required><option value="" disabled>Select a category</option>{CATEGORIES.map(category => <option key={category}>{category}</option>)}</select></label>
      <label>Description<textarea name="description" rows="5" placeholder="Describe what happened and who is affected." maxLength="4000" required /></label>
      <div className="form-columns">
        <label><span id="incident-impact-label">Impact</span><select aria-labelledby="incident-impact-label" value={impact} onChange={event => setImpact(Number(event.target.value))}>{LEVELS.map((level, index) => <option value={index + 1} key={level}>{index + 1} · {level}</option>)}</select></label>
        <label><span id="incident-urgency-label">Urgency</span><select aria-labelledby="incident-urgency-label" value={urgency} onChange={event => setUrgency(Number(event.target.value))}>{LEVELS.map((level, index) => <option value={index + 1} key={level}>{index + 1} · {level}</option>)}</select></label>
      </div>
      {policyError ? <div className="error retry" role="alert">{policyError}<button className="text-button" type="button" onClick={reload}>Retry</button></div> : <div className="priority-preview" aria-live="polite"><Clock3 size={20} /><div><strong>Priority preview</strong><p>{preview ? `Score ${preview.score} · ${preview.hours}-hour resolution target` : 'Loading resolution targets…'}</p></div>{preview && <Badge value={preview.priority} />}</div>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="panel-actions"><button className="secondary" type="button" onClick={onClose}>Cancel</button><button className="primary" type="submit" disabled={busy || !preview}>{busy ? 'Submitting…' : 'Submit incident'} <ArrowRight size={17} /></button></div>
    </form>
  </Panel>;
}

const ACTIONS = { 'In Progress': 'Start investigation', Closed: 'Confirm and close', Reopened: 'Reopen incident' };

export function IncidentDetail({ id, user, now, onClose, onUpdated }) {
  const [incident, setIncident] = useState(null);
  const [engineers, setEngineers] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [assignee, setAssignee] = useState('');
  const [resolution, setResolution] = useState('');
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let current = true;
    const path = `/incidents/${id}`;
    Promise.all([api.get(path), user.role === 'administrator' ? api.get('/engineers') : []])
      .then(([data, staff]) => {
        if (!current) return;
        setIncident(data);
        setEngineers(staff);
        setAssignee(data.assignee?._id ?? '');
      }).catch(failure => { if (current) setError(failure.message); });
    return () => { current = false; };
  }, [id, user.role, refresh]);

  async function apply(operation) {
    setBusy(true);
    setError('');
    try {
      await operation();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  function change(suffix, data) {
    return apply(async () => {
      const updated = await api.patch(`/incidents/${id}/${suffix}`, data);
      setIncident(updated);
      onUpdated(updated);
      setResolution('');
    });
  }

  return <Panel title={incident?.title ?? 'Incident details'} subtitle={incidentNumber(id)} onClose={onClose}>
    {error && <div className="error retry" role="alert">{error}<button className="text-button" onClick={() => { setError(''); setRefresh(refresh + 1); }}>Reload</button></div>}
    {!incident ? !error && <p role="status">Loading incident…</p> : <div className="detail-stack">
      <div className="detail-badges"><Badge value={incident.priority} /><Badge value={incident.status} /><SlaCell incident={incident} now={now} /></div>
      <dl className="detail-grid">
        <div><dt>Category</dt><dd>{incident.category}</dd></div><div><dt>Reported by</dt><dd>{incident.reporter?.name}</dd></div>
        <div><dt>Assignee</dt><dd>{incident.assignee?.name ?? 'Unassigned'}</dd></div><div><dt>SLA deadline</dt><dd>{displayDate(incident.slaDeadline)}</dd></div>
        <div><dt>Impact × urgency</dt><dd>{incident.impact} × {incident.urgency} = {incident.score}</dd></div><div><dt>Reported</dt><dd>{displayDate(incident.createdAt)}</dd></div>
      </dl>
      <section><h3>Description</h3><p className="body-text">{incident.description}</p></section>
      {incident.resolution && <section><h3>Resolution</h3><p className="body-text">{incident.resolution}</p></section>}
      {user.role === 'administrator' && !['Resolved', 'Closed'].includes(incident.status) && <form className="inline-form" onSubmit={event => { event.preventDefault(); change('assignment', { assignee }); }}>
        <label><span id="incident-assignee-label">Assign engineer</span><select aria-labelledby="incident-assignee-label" value={assignee} onChange={event => setAssignee(event.target.value)} required><option value="">{engineers.length ? 'Select an engineer' : 'No engineers available'}</option>{engineers.map(engineer => <option key={engineer._id} value={engineer._id}>{engineer.name}</option>)}</select></label>
        <button className="secondary" disabled={!assignee || assignee === incident.assignee?._id || busy}>{incident.assignee ? 'Reassign' : 'Assign'}</button>
      </form>}
      {incident.actions.includes('Resolved') && <form className="form-stack" onSubmit={event => { event.preventDefault(); change('status', { status: 'Resolved', resolution }); }}>
        <label>Resolution notes<textarea rows="3" maxLength="2000" value={resolution} onChange={event => setResolution(event.target.value)} required /></label>
        <div className="detail-actions"><button className="primary" disabled={busy}>Mark resolved</button></div>
      </form>}
      <div className="detail-actions">{incident.actions.filter(status => status !== 'Resolved').map(status => <button key={status} className={status === 'Reopened' ? 'secondary' : 'primary'} disabled={busy} onClick={() => change('status', { status })}>{ACTIONS[status]}</button>)}</div>
      <IncidentDiscussion id={id} />
      <section className="detail-section">
        <h3><Activity size={17} /> Activity</h3>
        <ul className="activity-list">{[...incident.activity].reverse().map(item => <li key={item._id}><div><strong>{item.actor?.name ?? 'Account removed'}</strong><span>{item.action}</span></div><time dateTime={item.at}>{displayDate(item.at)}</time></li>)}</ul>
      </section>
    </div>}
  </Panel>;
}
