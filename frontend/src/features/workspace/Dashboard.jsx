import { ROLE_LABELS } from '@resolveiq/shared/roles';
import { useContext, useEffect, useState } from 'react';
import { Bell, ChartNoAxesColumn, ChevronDown, CircleCheck, ClipboardList, Download, Gauge, LayoutGrid, LogOut, Menu, MessageSquare, Plus, Ticket, Timer, UserRound, Users, X } from 'lucide-react';
import AuditLog from '../admin/AuditLog.jsx';
import { exportIncidents } from '../admin/exportIncidents.js';
import SlaPolicies from '../admin/SlaPolicies.jsx';
import UserDirectory from '../admin/UserDirectory.jsx';
import { saveToken } from '../../api/client.js';
import Profile from '../auth/Profile.jsx';
import { Session } from '../auth/Session.js';
import Brand from '../../components/Brand.jsx';
import { IncidentConversation, IncidentMessages } from '../incidents/IncidentDiscussion.jsx';
import { IncidentList, Notifications } from '../incidents/IncidentList.jsx';
import { IncidentDetail, IncidentForm } from '../incidents/IncidentPanels.jsx';
import { useApiData } from '../../hooks/useApiData.js';
import ResourceState from './ResourceState.jsx';
import { EngineerPerformance, EngineerWorkload, isCompleted, isOverdue, OrganizationAnalytics, WorkspaceSummary } from './WorkspaceMetrics.jsx';

const PAGES = {
  mine: { label: 'My incidents', icon: Ticket, description: 'Track the incidents you reported and review updates from IT.' },
  pending: { label: 'Pending tasks', icon: ClipboardList, description: 'Assigned incidents that still need investigation or resolution.' },
  completed: { label: 'Completed tasks', icon: CircleCheck, description: 'Resolved and closed incidents currently assigned to you.' },
  assignments: { label: 'My workload', icon: Ticket, description: 'Review all your assigned incidents, workload totals, and resolution deadlines.' },
  performance: { label: 'My performance', icon: Gauge, description: 'Review resolution time and SLA attainment for your completed tasks.' },
  incidents: { label: 'All incidents', icon: Ticket, description: 'View and assign incidents across the organization.' },
  monitoring: { label: 'SLA monitoring', icon: Timer, description: 'Review open incidents by deadline and check which ones are overdue.' },
  users: { label: 'Users', icon: Users, description: 'Add employees and IT engineers, update roles, and manage account access.' },
  workload: { label: 'Engineer workload', icon: ClipboardList, description: 'Compare pending, overdue, and completed assignments.' },
  analytics: { label: 'Analytics', icon: ChartNoAxesColumn, description: 'Review incident volume by status, priority, and category.' },
  policies: { label: 'SLA policies', icon: Gauge, description: 'Configure the resolution target for each priority.' },
  audit: { label: 'Audit log', icon: ClipboardList, description: 'Review the latest incident, account, and SLA policy changes.' },
  messages: { label: 'Messages', icon: MessageSquare, description: 'Choose an incident to read and send messages about it.' },
  notifications: { label: 'Notifications', icon: Bell, description: 'View assignment, status, and comment updates for your incidents.' },
  profile: { label: 'My profile', icon: UserRound, description: 'Manage your name and password.' },
};

const WORKSPACES = {
  employee: {
    title: 'Employee dashboard', description: 'Report a technical issue and track your requests.',
    nav: ['mine', 'messages', 'notifications', 'profile'],
  },
  engineer: {
    title: 'IT engineer dashboard', description: 'Investigate assigned incidents, track deadlines, and review your workload.',
    nav: ['assignments', 'pending', 'completed', 'performance', 'messages', 'notifications'],
  },
  administrator: {
    title: 'Administrator dashboard', description: 'Monitor critical incidents, overdue work, and assignments across the organization.',
    nav: ['incidents', 'monitoring', 'users', 'workload', 'analytics', 'policies', 'audit', 'notifications'],
  },
};

function incidentQueue(page, role, incidents, now) {
  const deadlineOrder = (a, b) => a.slaDeadline.localeCompare(b.slaDeadline);
  const pending = incidents.filter(incident => !isCompleted(incident)).sort(deadlineOrder);
  if (page === 'pending' || (page === 'home' && role === 'engineer')) {
    return { title: 'Assigned work queue', scope: 'Pending tasks ordered by SLA deadline', rows: pending, slaView: true };
  }
  if (page === 'completed') {
    return { title: 'Completed work', scope: 'Resolved and closed assignments', rows: incidents.filter(isCompleted), slaView: true };
  }
  if (page === 'assignments') {
    return { title: 'Assigned incidents', scope: 'All your assignments ordered by SLA deadline', rows: [...incidents].sort(deadlineOrder), slaView: true };
  }
  if (page === 'monitoring') {
    const overdue = pending.filter(incident => isOverdue(incident, now)).length;
    return { title: 'Open incident deadlines', scope: `${overdue} overdue · Ordered by SLA deadline`, rows: pending, slaView: true };
  }
  if (page === 'home' && role === 'administrator') {
    return { title: 'Critical incidents', scope: 'Open critical incidents ordered by SLA deadline', rows: pending.filter(incident => incident.priority === 'Critical'), slaView: true };
  }
  if (page === 'mine' || (page === 'home' && role === 'employee')) {
    return { title: 'Incident history', scope: 'Incidents you have reported', rows: incidents };
  }
  if (page === 'incidents') return { title: 'Incident queue', scope: 'All incidents across the organization', rows: incidents, slaView: true };
  return null;
}

export default function Dashboard() {
  const { user, setUser } = useContext(Session);
  const [page, setPage] = useState('home');
  const [panel, setPanel] = useState(null);
  const [conversation, setConversation] = useState(null);
  const [navigation, setNavigation] = useState(false);
  const [profile, setProfile] = useState(false);
  const [now, setNow] = useState(Date.now);
  const { data, loading, error, reload } = useApiData('/incidents', 30_000);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const workspace = WORKSPACES[user.role];
  const view = page === 'home' ? { label: workspace.title, description: workspace.description } : PAGES[page];
  const nav = [['home', { label: 'Overview', icon: LayoutGrid }], ...workspace.nav.map(key => [key, PAGES[key]])];
  const incidents = data ?? [];
  const queue = incidentQueue(page, user.role, incidents, now);
  const unavailable = loading || Boolean(error);

  function navigate(key) {
    setPage(key);
    setNavigation(false);
    setProfile(false);
  }

  function logout() {
    saveToken('');
    setUser(null);
  }

  function openIncident(id, type) {
    if (type === 'comment') setConversation(id);
    else setPanel(id);
  }

  return <div className="workspace" data-role={user.role}>
    {navigation && <button aria-label="Close navigation" className="mobile-scrim" onClick={() => setNavigation(false)} />}
    <aside className={`sidebar ${navigation ? 'sidebar-open' : ''}`}>
      <div className="sidebar-brand"><Brand /><button className="icon-button mobile-close" onClick={() => setNavigation(false)} aria-label="Close navigation"><X size={20} /></button></div>
      <nav aria-label={`${ROLE_LABELS[user.role]} workspace`}>
        {nav.map(([key, { label, icon: Icon }]) => <button key={key} aria-current={page === key ? 'page' : undefined} onClick={() => navigate(key)}><Icon size={19} />{label}</button>)}
      </nav>
      <div className="sidebar-account">
        {profile && <div className="profile-menu"><span>{user.email}</span><button onClick={() => navigate('profile')}><UserRound size={16} /> My profile</button><button onClick={logout}><LogOut size={16} /> Sign out</button></div>}
        <button className="profile" aria-expanded={profile} onClick={() => setProfile(!profile)}><span className="avatar">{user.name.trim().split(/\s+/).slice(0, 2).map(word => word[0].toUpperCase()).join('')}</span><span className="profile-name"><strong>{user.name}</strong><small>{ROLE_LABELS[user.role]}</small></span><ChevronDown size={16} /></button>
      </div>
    </aside>
    <div className="workspace-main">
      <header className="topbar">
        <button className="icon-button menu-button" onClick={() => setNavigation(true)} aria-label="Open navigation"><Menu size={22} /></button>
        <div className="breadcrumb"><span className="workspace-role">{ROLE_LABELS[user.role]}</span><span>/</span><strong>{page === 'home' ? 'Overview' : view.label}</strong></div>
        <button className="icon-button top-bell" aria-label="View notifications" onClick={() => navigate('notifications')}><Bell size={20} /></button>
      </header>
      <main className="dashboard">
        <div className="page-heading"><div><h1>{view.label}</h1><p>{view.description}</p></div>
          {(page === 'home' || page === 'mine') && user.role === 'employee' && <button className="primary" onClick={() => setPanel('create')}><Plus size={19} /> New incident</button>}
          {page === 'incidents' && <div className="page-actions">
            <button className="secondary" disabled={unavailable || !incidents.length} onClick={() => exportIncidents(incidents, now)}><Download size={17} /> Export CSV</button>
            <button className="primary" onClick={() => setPanel('create')}><Plus size={19} /> New incident</button>
          </div>}
          {page === 'analytics' && <button className="secondary" disabled={unavailable || !incidents.length} onClick={() => exportIncidents(incidents, now)}><Download size={17} /> Export CSV</button>}
        </div>
        {(page === 'home' || page === 'assignments') && <WorkspaceSummary role={user.role} incidents={incidents} now={now} unavailable={unavailable} />}
        {(queue || ['analytics', 'workload', 'performance'].includes(page)) && error && <ResourceState {...{ error, reload }} />}
        {queue && <IncidentList key={page} incidents={queue.rows} now={now} loading={loading} unavailable={Boolean(error)} title={queue.title} scope={queue.scope} slaView={queue.slaView} onOpen={setPanel} />}
        {page === 'notifications' && <Notifications onOpen={openIncident} />}
        {page === 'messages' && (unavailable ? <ResourceState {...{ error, loading, reload }} label="incidents" /> : <IncidentMessages incidents={incidents} role={user.role} onOpen={setConversation} />)}
        {page === 'profile' && <Profile />}
        {page === 'performance' && <EngineerPerformance incidents={incidents} now={now} unavailable={unavailable} />}
        {page === 'users' && <UserDirectory />}
        {page === 'policies' && <SlaPolicies />}
        {page === 'audit' && <AuditLog onOpenIncident={setPanel} />}
        {page === 'analytics' && (data ? <OrganizationAnalytics incidents={incidents} /> : <ResourceState loading={loading} label="incidents" />)}
        {page === 'workload' && (data ? <EngineerWorkload incidents={incidents} now={now} /> : <ResourceState loading={loading} label="incidents" />)}
      </main>
    </div>
    {panel === 'create' ? <IncidentForm onClose={() => setPanel(null)} onCreated={incident => { reload(); setPanel(current => current === 'create' ? incident._id : current); }} /> : panel && <IncidentDetail key={panel} id={panel} user={user} now={now} onClose={() => setPanel(null)} onUpdated={reload} />}
    {conversation && <IncidentConversation key={conversation} id={conversation} user={user} onClose={() => setConversation(null)} onOpenIncident={() => { setPanel(conversation); setConversation(null); }} />}
  </div>;
}
