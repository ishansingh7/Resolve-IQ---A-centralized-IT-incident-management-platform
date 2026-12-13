import {
  Activity, ArrowDown, ArrowRight, Bell, ChartNoAxesColumn, Check, ChevronRight,
  CircleCheck, ClipboardList, Clock3, Headphones, LayoutGrid, LogIn, MessageSquare,
  Plus, ShieldCheck, Ticket, UserRound, Wifi, Wrench,
} from 'lucide-react';
import Brand from '../../components/Brand.jsx';
import './home.css';

const features = [
  { icon: Ticket, title: 'Incident tracking', description: 'Capture technical issues with an impact and urgency rating. Follow the assignee, priority, and status from report to resolution.' },
  { icon: Clock3, title: 'SLA deadlines', description: 'Set resolution targets by priority. See which incidents are on track, at risk, or overdue.' },
  { icon: MessageSquare, title: 'Incident conversations', description: 'Employees and engineers share updates in the same thread. Notifications link back to the incident or conversation.' },
  { icon: ChartNoAxesColumn, title: 'Workload and reporting', description: 'Review pending and completed work, resolution times, and SLA performance. Administrators can export incident data.' },
];

const workflow = [
  { icon: ClipboardList, title: 'Report an issue', description: 'The employee describes the problem and selects its impact and urgency. ResolveIQ calculates the priority and deadline.' },
  { icon: Wrench, title: 'Assign and investigate', description: 'An administrator assigns an engineer. The engineer starts the investigation and asks questions or shares progress in the incident thread.' },
  { icon: CircleCheck, title: 'Resolve and confirm', description: 'The engineer submits resolution notes. The employee confirms the fix and closes the incident, or reopens it if the problem persists.' },
];

const roles = [
  { icon: UserRound, title: 'Employees', items: ['Register and manage your profile', 'Report incidents and see your assigned engineer', 'Track priority, progress, and deadlines', 'Message IT and receive updates', 'Confirm a fix or reopen an incident'] },
  { icon: Headphones, title: 'IT engineers', items: ['View assigned, pending, and completed incidents', 'Start investigations and update incident status', 'Message employees in the incident thread', 'Track deadlines and submit resolution notes', 'Review your workload and SLA performance'] },
  { icon: ShieldCheck, title: 'Administrators', items: ['Manage employee and engineer accounts', 'Assign and reassign incidents', 'Configure SLA targets and monitor deadlines', 'Review workload, analytics, and audit history', 'Export the incident queue as CSV'] },
];

const previewIncidents = [
  { icon: Wifi, title: 'VPN connection drops', category: 'Network', priority: 'High', status: 'In progress', tone: 'amber' },
  { icon: UserRound, title: 'Unable to access shared drive', category: 'Access', priority: 'Medium', status: 'Open', tone: 'blue' },
  { icon: CircleCheck, title: 'Printer offline', category: 'Hardware', priority: 'Low', status: 'Resolved', tone: 'green' },
];

function WorkspacePreview() {
  return <figure className="home-preview">
    <div className="home-preview-window" aria-hidden="true">
      <div className="home-preview-bar"><span><i /><i /><i /></span><strong>Incident workspace</strong><Bell size={15} /></div>
      <div className="home-preview-layout">
        <div className="home-preview-rail"><LayoutGrid size={16} /><Ticket size={16} /><MessageSquare size={16} /><ChartNoAxesColumn size={16} /></div>
        <div className="home-preview-main">
          <div className="home-preview-heading"><strong>Incident overview</strong><span><Plus size={12} /> New incident</span></div>
          <div className="home-preview-metrics">
            <div><span><Ticket size={13} /> Open</span><strong>12</strong></div>
            <div><span><Activity size={13} /> In progress</span><strong>5</strong></div>
            <div><span><CircleCheck size={13} /> Resolved</span><strong>8</strong></div>
          </div>
          <div className="home-preview-table">
            <div className="home-preview-labels"><span>Incident</span><span>Priority</span><span>Status</span></div>
            {previewIncidents.map(({ icon: Icon, title, category, priority, status, tone }) => <div className="home-preview-row" key={title}>
              <span className="home-preview-subject"><Icon size={14} /><span><strong>{title}</strong><small>{category}</small></span></span>
              <span>{priority}</span><span className={'home-preview-status ' + tone}>{status}</span>
            </div>)}
          </div>
        </div>
      </div>
    </div>
    <figcaption><span><Clock3 size={14} /></span> Example incident workspace</figcaption>
  </figure>;
}

export default function Home() {
  return <div className="home-page">
    <header className="home-header">
      <div className="home-shell home-header-content">
        <a href="/" aria-label="ResolveIQ home"><Brand /></a>
        <nav aria-label="Homepage" className="home-nav">
          <a href="#features">Features</a><a href="#workflow">How it works</a><a href="#roles">Workspaces</a>
        </nav>
        <div className="home-header-actions">
          <a className="home-button home-button-outline" href="/login"><LogIn size={17} /> Log in</a>
          <a className="home-button home-button-primary" href="/register">Create account <ArrowRight size={16} /></a>
        </div>
      </div>
    </header>

    <main>
      <section className="home-hero">
        <div className="home-shell home-hero-content">
          <div className="home-hero-copy">
            <p className="home-kicker"><span /> IT incident management</p>
            <h1>From IT issue to <em>confirmed fix.</em></h1>
            <p className="home-hero-description">Report technical problems, keep employees and engineers in the same conversation, and track every incident through to resolution.</p>
            <div className="home-hero-actions">
              <a className="home-button home-button-primary" href="/login">Log in to ResolveIQ <ArrowRight size={18} /></a>
              <a className="home-button home-button-outline" href="#features">Explore features <ArrowDown size={16} /></a>
            </div>
          </div>
          <WorkspacePreview />
        </div>
      </section>

      <section className="home-section home-shell" id="features" aria-labelledby="features-title">
        <div className="home-section-heading"><h2 id="features-title">Manage incidents in one place</h2><p>See who owns each issue, what has changed, and when a fix is due.</p></div>
        <div className="home-feature-grid">
          {features.map(({ icon: Icon, title, description }) => <article className="home-feature-card" key={title}>
            <span className="home-card-icon"><Icon size={22} /></span><h3>{title}</h3><p>{description}</p>
          </article>)}
        </div>
      </section>

      <section className="home-workflow" id="workflow" aria-labelledby="workflow-title">
        <div className="home-section home-shell">
          <div className="home-section-heading"><h2 id="workflow-title">How it works</h2></div>
          <ol className="home-workflow-grid">
            {workflow.map(({ icon: Icon, title, description }) => <li key={title}>
              <span className="home-card-icon"><Icon size={23} /></span><h3>{title}</h3><p>{description}</p>
            </li>)}
          </ol>
        </div>
      </section>

      <section className="home-section home-shell" id="roles" aria-labelledby="roles-title">
        <div className="home-section-heading"><h2 id="roles-title">Workspaces for every role</h2></div>
        <div className="home-role-grid">
          {roles.map(({ icon: Icon, title, items }) => <article className="home-role-card" key={title}>
            <div><span className="home-card-icon"><Icon size={21} /></span><h3>{title}</h3></div>
            <ul>{items.map(item => <li key={item}><Check size={16} />{item}</li>)}</ul>
          </article>)}
        </div>
      </section>

      <div className="home-shell">
        <section className="home-cta" aria-labelledby="home-cta-title">
          <div><h2 id="home-cta-title">Need to report an IT issue?</h2><p>Create an employee account or log in to your workspace.</p></div>
          <div className="home-cta-actions">
            <a className="home-button home-button-light" href="/register">Create account <ArrowRight size={17} /></a>
            <a className="home-button home-button-inverse" href="/login">Log in <ChevronRight size={16} /></a>
          </div>
        </section>
      </div>
    </main>

    <footer className="home-shell home-footer"><a href="/" aria-label="ResolveIQ home"><Brand /></a><p>IT incident and service-level management</p></footer>
  </div>;
}
