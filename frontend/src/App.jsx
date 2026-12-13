import { useEffect, useState } from 'react';
import { api, hasToken } from './api/client.js';
import { Session } from './features/auth/Session.js';
import SignIn from './features/auth/SignIn.jsx';
import Brand from './components/Brand.jsx';
import Home from './features/home/Home.jsx';
import Dashboard from './features/workspace/Dashboard.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(hasToken);
  const [sessionError, setSessionError] = useState('');

  useEffect(() => {
    function expired() { setUser(null); setSessionError('Your session expired. Sign in again.'); }
    window.addEventListener('resolveiq:expired', expired);
    return () => window.removeEventListener('resolveiq:expired', expired);
  }, []);

  useEffect(() => {
    if (!checking) return;
    api.get('/auth/me').then(setUser).catch(error => {
      setSessionError(error.message);
    }).finally(() => setChecking(false));
  }, [checking]);

  const path = window.location.pathname.replace(/\/$/, '');
  const register = path === '/register';
  const showAuth = register || path === '/login' || Boolean(sessionError);

  if (checking) return <main className="app-loading" role="status"><Brand /><p>Restoring your session…</p></main>;
  return <Session.Provider value={{ user, setUser: value => { setSessionError(''); setUser(value); } }}>
    {user ? <Dashboard /> : showAuth ? <SignIn register={register} sessionError={sessionError} /> : <Home />}
  </Session.Provider>;
}
