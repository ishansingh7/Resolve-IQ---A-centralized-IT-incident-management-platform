import { useState } from 'react';
import { api } from '../../api/client.js';
import { Badge } from '../incidents/IncidentList.jsx';
import { useApiData } from '../../hooks/useApiData.js';
import ResourceState from '../workspace/ResourceState.jsx';

export default function SlaPolicies() {
  const { data, error, loading, reload } = useApiData('/sla-policies');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [saveError, setSaveError] = useState('');

  async function save(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const targets = Object.fromEntries(data.map(({ priority }) => [priority, Number(form.get(priority))]));
    setBusy(true);
    setNotice('');
    setSaveError('');
    try {
      await api.put('/admin/sla-policies', { targets });
      setNotice('Resolution targets saved.');
      reload();
    } catch (failure) {
      setSaveError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return <section className="surface settings-card" aria-labelledby="sla-policy-title">
    <h2 id="sla-policy-title">Resolution targets</h2>
    <p className="muted">New incidents use these targets. Existing incidents keep their original deadlines.</p>
    <ResourceState {...{ error, loading, reload }} label="SLA policies" />
    {data && <form key={data.map(policy => policy.hours).join('-')} className="form-stack" onSubmit={save}>
      <div className="form-columns policy-grid">{data.map(({ priority, hours }) => <label key={priority}>
        <Badge value={priority} /><span className="sr-only">{priority} target hours</span>
        <span className="input-with-unit"><input name={priority} type="number" min="1" max="720" step="1" defaultValue={hours} required /><span aria-hidden="true">hours</span></span>
      </label>)}</div>
      {saveError && <p className="error" role="alert">{saveError}</p>}
      {notice && <p className="success" role="status">{notice}</p>}
      <div><button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save SLA targets'}</button></div>
    </form>}
  </section>;
}
