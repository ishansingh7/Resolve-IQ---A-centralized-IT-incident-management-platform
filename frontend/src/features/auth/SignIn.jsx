import { ROLE_LABELS, ROLES } from '@resolveiq/shared/roles';
import { useContext, useState } from 'react';
import { ArrowLeft, ArrowRight, CircleCheck, Clock3, LifeBuoy, Ticket } from 'lucide-react';
import { api, saveToken } from '../../api/client.js';
import Brand from '../../components/Brand.jsx';
import { Session } from './Session.js';

export default function SignIn({ register, sessionError }) {
  const setUser = useContext(Session).setUser;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(sessionError);

  async function submit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    try {
      const { token, user } = await api.post(register ? '/auth/register' : '/auth/login', data);
      saveToken(token);
      window.history.replaceState(null, '', '/');
      setUser(user);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return <main className="auth-layout">
    <section className="auth-main">
      <a href="/" className="auth-home" aria-label="ResolveIQ home"><Brand /></a>
      <div className="auth-content">
        <h1>{register ? 'Create your account' : 'Sign in to ResolveIQ'}</h1>
        <p>{register ? 'Register as an employee to report and track IT incidents.' : 'Manage incidents and keep track of resolution deadlines.'}</p>
        <form key={String(register)} className="form-stack" onSubmit={submit}>
          {register && <label>Full name<input name="name" autoComplete="name" maxLength="80" required /></label>}
          {!register && <label>
            <span id="sign-in-role-label">Role</span>
            <select name="role" aria-labelledby="sign-in-role-label" defaultValue="" required>
              <option value="" disabled>Select your role</option>
              {ROLES.map(role => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
            </select>
          </label>}
          <label>Email address<input name="email" type="email" autoComplete="username" placeholder="you@example.com" required /></label>
          <label>Password<input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} minLength={register ? 8 : undefined} required /></label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="primary auth-submit" type="submit" disabled={busy}>{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'} <ArrowRight size={18} /></button>
        </form>
        <p className="auth-switch">{register ? 'Already registered?' : 'New to ResolveIQ?'} <a className="text-button" href={register ? '/login' : '/register'}>{register ? 'Sign in' : 'Create an account'}</a></p>
      </div>
      <a className="auth-footer auth-back" href="/"><ArrowLeft size={15} /> Back to home</a>
    </section>
    <aside className="auth-art" aria-hidden="true">
      <div className="auth-grid" />
      <div className="auth-visual">
        <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" /><div className="art-orbit orbit-three" />
        <div className="art-center"><LifeBuoy size={88} strokeWidth={1.5} /></div>
        <div className="art-icon art-clock"><Clock3 size={26} /></div><div className="art-icon art-check"><CircleCheck size={26} /></div><div className="art-icon art-ticket"><Ticket size={26} /></div>
      </div>
    </aside>
  </main>;
}
