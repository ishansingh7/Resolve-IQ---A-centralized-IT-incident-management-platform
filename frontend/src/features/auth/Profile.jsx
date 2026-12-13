import { useContext, useState } from 'react';
import { ROLE_LABELS } from '@resolveiq/shared/roles';
import { api, saveToken } from '../../api/client.js';
import { Session } from './Session.js';

export default function Profile() {
  const { user, setUser } = useContext(Session);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  async function save(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const { name, currentPassword, newPassword } = Object.fromEntries(new FormData(form));
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      const result = await api.patch('/auth/me', { name, ...(newPassword && { currentPassword, newPassword }) });
      saveToken(result.token);
      setUser(result.user);
      form.elements.currentPassword.value = '';
      form.elements.newPassword.value = '';
      setSaved(true);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return <section className="surface settings-card" aria-labelledby="profile-details">
    <h2 id="profile-details">Account details</h2>
    <form className="form-stack" onSubmit={save}>
      <label>Full name<input name="name" autoComplete="name" defaultValue={user.name} maxLength="80" required /></label>
      <div className="form-columns">
        <label>Email address<input type="email" value={user.email} readOnly /></label>
        <label>Role<input value={ROLE_LABELS[user.role]} readOnly /></label>
      </div>
      <h3>Change password</h3>
      <div className="form-columns">
        <label>Current password<input name="currentPassword" type="password" autoComplete="current-password" /></label>
        <label>New password<input name="newPassword" type="password" autoComplete="new-password" minLength="8" maxLength="72" /></label>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {saved && <p className="success" role="status">Profile saved.</p>}
      <div><button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button></div>
    </form>
  </section>;
}
