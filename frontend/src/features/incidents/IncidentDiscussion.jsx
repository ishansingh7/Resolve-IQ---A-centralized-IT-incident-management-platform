import { incidentNumber } from '@resolveiq/shared/incidents';
import { ROLE_LABELS } from '@resolveiq/shared/roles';
import { ArrowRight, MessageSquare, Send } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../api/client.js';
import Panel from '../../components/Panel.jsx';
import { useApiData } from '../../hooks/useApiData.js';
import ResourceState from '../workspace/ResourceState.jsx';
import { Badge, displayDate } from './IncidentList.jsx';

function participant(incident, role) {
  if (role === 'employee') return incident.assignee?.name ? `IT engineer · ${incident.assignee.name}` : 'Waiting for an IT engineer';
  if (role === 'engineer') return incident.reporter?.name ? `Reported by ${incident.reporter.name}` : 'Reporter unavailable';
  return null;
}

export function IncidentMessages({ incidents, role, onOpen }) {
  return <section className="surface notifications" aria-label="Incident conversations">
    {incidents.length ? incidents.map(incident => <button className="notification" key={incident._id} onClick={() => onOpen(incident._id)}>
      <span className="stat-icon blue"><MessageSquare size={18} /></span>
      <span><strong>{incident.title}</strong><span>{incidentNumber(incident._id)} · {participant(incident, role)}</span></span>
      <Badge value={incident.status} /><ArrowRight size={17} />
    </button>) : <div className="empty"><span><MessageSquare size={22} /></span><strong>No incident conversations yet</strong>
      <p>{role === 'engineer' ? 'Your assigned incidents will appear here.' : 'Report an incident to start a conversation with IT.'}</p>
    </div>}
  </section>;
}

export function IncidentConversation({ id, user, onClose, onOpenIncident }) {
  const { data: incident, error, loading, reload } = useApiData(`/incidents/${id}`, 30_000);

  return <Panel title={incident?.title ?? 'Incident conversation'} subtitle={incidentNumber(id)} onClose={onClose}>
    {error || loading ? <ResourceState {...{ error, loading, reload }} label="incident" /> : <div className="detail-stack">
      <div className="conversation-context">
        <div><p className="muted">{participant(incident, user.role)}</p><Badge value={incident.status} /></div>
        <button className="text-button" onClick={onOpenIncident}>View incident <ArrowRight size={15} /></button>
      </div>
      <IncidentDiscussion id={id} />
    </div>}
  </Panel>;
}

export function IncidentDiscussion({ id }) {
  const path = `/incidents/${id}/comments`;
  const { data: comments, error, loading, reload } = useApiData(path, 10_000);
  const [comment, setComment] = useState('');
  const [sendError, setSendError] = useState('');
  const [sending, setSending] = useState(false);

  async function send(event) {
    event.preventDefault();
    setSending(true);
    setSendError('');
    try {
      await api.post(path, { body: comment });
      setComment('');
      reload();
    } catch (failure) {
      setSendError(failure.message);
    } finally {
      setSending(false);
    }
  }

  return <section className="detail-section" aria-label="Incident discussion">
    <h3><MessageSquare size={17} /> Discussion</h3>
    <ResourceState {...{ error, loading, reload }} label="messages" />
    {comments?.length === 0 && <p className="muted">No messages yet.</p>}
    <div role="log" aria-label="Incident messages">
      {comments?.map(note => <article className="comment" key={note._id}>
        <div>
          <div><strong>{note.author?.name ?? 'Account removed'}</strong> {note.author && <small>{ROLE_LABELS[note.author.role]}</small>}</div>
          <time dateTime={note.createdAt}>{displayDate(note.createdAt)}</time>
        </div>
        <p className="body-text">{note.body}</p>
      </article>)}
    </div>
    <form className="form-stack" onSubmit={send}>
      <label>Message<textarea rows="3" maxLength="2000" value={comment} onChange={event => setComment(event.target.value)} readOnly={sending} required /></label>
      {sendError && <p className="error" role="alert">{sendError}</p>}
      <div className="detail-actions"><button className="primary" disabled={sending || !comment.trim()}>{sending ? 'Sending…' : 'Send message'} <Send size={16} /></button></div>
    </form>
  </section>;
}
