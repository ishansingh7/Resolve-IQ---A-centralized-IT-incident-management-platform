import { useState } from 'react';
import { Users } from 'lucide-react';
import { WORKLOAD_POINTS } from '@resolveiq/shared/incidents';
import { useApiData } from '../../hooks/useApiData.js';
import ResourceState from '../workspace/ResourceState.jsx';

const weights = Object.entries(WORKLOAD_POINTS).map(([priority, points]) => priority + ' ' + points).join(' \u00b7 ');

export default function EngineerAssignment({ current, busy, onAssign }) {
  const { data: engineers, error, loading, reload } = useApiData('/engineers', 30000);
  const [selected, setSelected] = useState('');
  const canAssign = selected !== current && engineers?.some(engineer => engineer._id === selected);

  return <section className="detail-section">
    <h3><Users size={17} /> Assign IT engineer</h3>
    <ResourceState {...{ error, loading, reload }} label="engineer workloads" />
    {engineers?.length === 0 && <p className="muted">No active engineers available.</p>}
    {!!engineers?.length && <form onSubmit={event => {
      event.preventDefault();
      if (canAssign && !busy) onAssign(selected);
    }}>
      <p className="muted">Lowest workload first. Each active incident adds points.</p>
      <p className="muted">{weights}</p>
      <div className="engineer-options" role="radiogroup" aria-label="Assign engineer">
        {engineers.map(engineer => <label className="engineer-option" key={engineer._id}>
          <input type="radio" name="assignee" value={engineer._id} checked={selected === engineer._id}
            disabled={busy} onChange={() => setSelected(engineer._id)} />
          <span>
            <strong>{engineer.name}</strong>
            {engineer.recommended && <span className="recommendation">Recommended</span>}
            <small>{engineer.activeIncidents} active {engineer.activeIncidents === 1 ? 'incident' : 'incidents'}
              {current === engineer._id && ' \u00b7 Current assignee'}</small>
          </span>
          <strong>{engineer.workloadPoints} {engineer.workloadPoints === 1 ? 'pt' : 'pts'}</strong>
        </label>)}
      </div>
      <div className="detail-actions"><button className="primary" disabled={busy || !canAssign}>
        {current ? 'Reassign' : 'Assign'}
      </button></div>
    </form>}
  </section>;
}
