import { useState } from 'react';
import { MANAGED_ROLES, ROLE_LABELS } from '@resolveiq/shared/roles';
import { Plus, Search } from 'lucide-react';
import { api } from '../../api/client.js';
import Panel from '../../components/Panel.jsx';
import { Badge } from '../incidents/IncidentList.jsx';
import { useApiData } from '../../hooks/useApiData.js';
import ResourceState from '../workspace/ResourceState.jsx';

function AccountForm({ account, onClose, onSaved }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save(event) {
    event.preventDefault();
    const { name, email, password, role, status } = Object.fromEntries(new FormData(event.currentTarget));
    setError('');
    setBusy(true);
    try {
      const result = account
        ? await api.patch(`/admin/users/${account._id}`, { name, role, active: status === 'active' })
        : await api.post('/admin/users', { name, email, password, role });
      onSaved(result);
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  }

  return <Panel title={account ? 'Edit account' : 'Add account'} onClose={onClose}>
    <form className="form-stack" onSubmit={save}>
      <label>Full name<input name="name" defaultValue={account?.name} maxLength="80" required /></label>
      <label>Email address<input name="email" type="email" autoComplete="off" defaultValue={account?.email} readOnly={Boolean(account)} required /></label>
      <label><span id="account-role-label">Role</span><select aria-labelledby="account-role-label" name="role" defaultValue={account?.role ?? ''} required>
        <option value="" disabled>Select a role</option>{MANAGED_ROLES.map(role => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
      </select></label>
      {account ? <label><span id="account-status-label">Account status</span><select aria-labelledby="account-status-label" name="status" defaultValue={account.active ? 'active' : 'inactive'}>
        <option value="active">Active</option><option value="inactive">Inactive</option>
      </select></label> : <label>Initial password<input name="password" type="password" autoComplete="new-password" minLength="8" maxLength="72" required /></label>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="panel-actions"><button type="button" className="secondary" onClick={onClose}>Cancel</button>
        <button className="primary" disabled={busy}>{busy ? 'Saving…' : account ? 'Save changes' : 'Create account'}</button></div>
    </form>
  </Panel>;
}

export default function UserDirectory() {
  const { data, error, loading, reload } = useApiData('/admin/users');
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [editor, setEditor] = useState(null);
  const [notice, setNotice] = useState('');
  const query = search.trim().toLowerCase();
  const rows = data?.filter(user => (!role || user.role === role) && [user.name, user.email].some(value => value.toLowerCase().includes(query)));

  return <>
    {notice && <p className="success" role="status">{notice}</p>}
    <section className="surface" aria-label="User directory">
      <div className="filters directory-filters">
        <label className="search"><Search size={18} /><input type="search" placeholder="Search names or emails…" aria-label="Search users" value={search} onChange={event => setSearch(event.target.value)} /></label>
        <div className="select-filters"><select aria-label="Filter by role" value={role} onChange={event => setRole(event.target.value)}><option value="">All roles</option>{Object.entries(ROLE_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></div>
        <button className="primary" onClick={() => setEditor('create')}><Plus size={18} /> Add account</button>
      </div>
      {(loading || error) && <div className="surface-padding"><ResourceState {...{ error, loading, reload }} label="accounts" /></div>}
      {rows?.length > 0 && <div className="table-wrap"><table className="workspace-table" role="table">
        <thead><tr><th scope="col">Name</th><th scope="col">Role</th><th scope="col">Status</th><th scope="col" aria-label="Account actions" /></tr></thead>
        <tbody role="rowgroup">{rows.map(user => <tr role="row" key={user._id}>
          <td role="cell"><strong>{user.name}</strong><small>{user.email}</small></td>
          <td role="cell" data-label="Role">{ROLE_LABELS[user.role]}</td>
          <td role="cell" data-label="Status"><Badge value={user.active ? 'Active' : 'Inactive'} /></td>
          <td role="cell" data-label="Actions">{MANAGED_ROLES.includes(user.role) && <button className="text-button" aria-label={`Edit ${user.name}`} onClick={() => setEditor(user)}>Edit</button>}</td>
        </tr>)}</tbody>
      </table></div>}
      {rows?.length === 0 && <p className="surface-padding muted">No matching accounts.</p>}
    </section>
    {editor && <AccountForm account={editor === 'create' ? null : editor} onClose={() => setEditor(null)} onSaved={user => {
      setNotice(`${user.name} ${editor === 'create' ? 'was added' : 'was updated'}.`);
      setEditor(null);
      reload();
    }} />}
  </>;
}
