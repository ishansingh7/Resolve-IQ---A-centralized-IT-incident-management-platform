import { CATEGORIES, STATUSES, WORKLOAD_POINTS } from '@resolveiq/shared/incidents';
import { deadlineFor, priorityFor, slaStatus } from '@resolveiq/shared/sla';
import mongoose from 'mongoose';
import { Comment } from '../models/Comment.js';
import { Incident } from '../models/Incident.js';
import { User } from '../models/User.js';
import { effectivePolicies } from './slaPolicies.js';
import { actionsFor, scopeFor } from '../services/incidentAccess.js';
import { HttpError } from '../utils/HttpError.js';
import { requiredText } from '../utils/validation.js';

const PEOPLE = 'name email role';

function present(incident, user) {
  return { ...incident, slaStatus: slaStatus(incident), actions: actionsFor(user, incident) };
}

async function incidentFor(req) {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) throw new HttpError(404, 'Incident not found.');
  const incident = await Incident.findOne({ _id: req.params.id, ...scopeFor(req.user) });
  if (!incident) throw new HttpError(404, 'Incident not found.');
  return incident;
}

async function incidentDetails(incident, user) {
  await incident.populate([
    { path: 'reporter assignee', select: PEOPLE },
    { path: 'activity.actor', select: 'name role' },
  ]);
  const data = incident.toObject();
  data.activity = data.activity.map(({ _id, actor, action, at }) => ({ _id, actor, action, at }));
  return present(data, user);
}

function participantsExcept(incident, actor) {
  return [incident.reporter, incident.assignee].filter(id => id && String(id) !== String(actor));
}

function record(incident, actor, action, at) {
  incident.activity.push({ actor, action, at, recipients: participantsExcept(incident, actor) });
}

export async function listIncidents(req, res) {
  const incidents = await Incident.find(scopeFor(req.user)).select('-activity -__v')
    .sort({ createdAt: -1 }).populate('reporter assignee', PEOPLE).lean();
  res.json(incidents.map(incident => present(incident, req.user)));
}

export async function createIncident(req, res) {
  if (req.user.role === 'engineer') throw new HttpError(403, 'Incident reporting is available to employees and administrators.');
  const { impact, urgency, category } = req.body ?? {};
  if (!CATEGORIES.includes(category)) throw new HttpError(400, 'Select a valid category.');
  const policies = await effectivePolicies();
  let priority;
  try {
    priority = priorityFor(impact, urgency, policies);
  } catch (error) {
    throw new HttpError(400, error.message);
  }
  const now = new Date();
  const incident = new Incident({
    title: requiredText(req.body.title, 'Title', 120),
    description: requiredText(req.body.description, 'Description', 4000),
    category, impact, urgency, reporter: req.user._id,
    priority: priority.priority, score: priority.score,
    slaHours: priority.hours, slaDeadline: deadlineFor(now, priority.hours), createdAt: now,
  });
  record(incident, req.user._id, 'Reported the incident', now);
  await incident.save();
  res.status(201).json(await incidentDetails(incident, req.user));
}

export async function getIncident(req, res) {
  res.json(await incidentDetails(await incidentFor(req), req.user));
}

export async function assignIncident(req, res) {
  const incident = await incidentFor(req);
  if (['Closed', 'Resolved'].includes(incident.status)) throw new HttpError(409, 'Reopen the incident before assigning it.');
  const assigneeId = req.body?.assignee;
  if (!mongoose.isObjectIdOrHexString(assigneeId)) throw new HttpError(400, 'Select a valid engineer.');
  const engineer = await User.findOne({ _id: assigneeId, role: 'engineer', active: { $ne: false } });
  if (!engineer) throw new HttpError(400, 'Select an active IT engineer.');
  if (String(incident.assignee) !== String(engineer._id)) {
    incident.assignee = engineer._id;
    record(incident, req.user._id, `Assigned the incident to ${engineer.name}`, new Date());
    await incident.save();
  }
  res.json(await incidentDetails(incident, req.user));
}

export async function updateStatus(req, res) {
  const incident = await incidentFor(req);
  const status = req.body?.status;
  if (!STATUSES.includes(status)) throw new HttpError(400, 'Select a valid status.');
  if (!actionsFor(req.user, incident).includes(status)) throw new HttpError(409, 'This status change is unavailable.');
  const now = new Date();
  if (status === 'Resolved') {
    incident.resolution = requiredText(req.body.resolution, 'Resolution', 2000);
    incident.resolvedAt = now;
  } else if (status === 'Reopened') {
    incident.resolution = '';
    incident.resolvedAt = null;
  }
  incident.status = status;
  record(incident, req.user._id, `Changed status to ${status}`, now);
  await incident.save();
  res.json(await incidentDetails(incident, req.user));
}

export async function listComments(req, res) {
  const incident = await incidentFor(req);
  res.json(await Comment.find({ incident: incident._id }).select('-recipients').sort({ createdAt: 1, _id: 1 }).populate('author', 'name role').lean());
}

export async function addComment(req, res) {
  const incident = await incidentFor(req);
  const body = requiredText(req.body?.body, 'Comment', 2000);
  const comment = await Comment.create({ incident: incident._id, author: req.user._id, body, recipients: participantsExcept(incident, req.user._id) });
  await comment.populate('author', 'name role');
  const data = comment.toObject();
  delete data.recipients;
  res.status(201).json(data);
}

export async function listEngineers(_req, res) {
  const [engineers, totals] = await Promise.all([
    User.find({ role: 'engineer', active: { $ne: false } }).select(PEOPLE).sort({ name: 1, _id: 1 }).lean(),
    Incident.aggregate([
      { $match: { assignee: { $ne: null }, status: { $in: ['Open', 'In Progress', 'Reopened'] } } },
      { $group: { _id: { engineer: '$assignee', priority: '$priority' }, count: { $sum: 1 } } },
    ]),
  ]);
  const roster = engineers.map(engineer => ({ ...engineer, activeIncidents: 0, workloadPoints: 0 }));
  const byId = new Map(roster.map(engineer => [String(engineer._id), engineer]));
  for (const { _id, count } of totals) {
    const engineer = byId.get(String(_id.engineer));
    if (!engineer) continue;
    engineer.activeIncidents += count;
    engineer.workloadPoints += count * WORKLOAD_POINTS[_id.priority];
  }
  // Stable sorting preserves name and ID order when workloads and counts match.
  roster.sort((a, b) => a.workloadPoints - b.workloadPoints || a.activeIncidents - b.activeIncidents);
  res.json(roster.map((engineer, index) => ({ ...engineer, recommended: index === 0 })));
}

export async function listNotifications(req, res) {
  const userId = req.user._id;
  const limit = 30;
  const scope = scopeFor(req.user);
  const commentScope = Object.fromEntries(Object.entries(scope).map(([field, value]) => [`ticket.${field}`, value]));
  const [activity, comments] = await Promise.all([
    Incident.aggregate([
      { $match: { ...scope, 'activity.recipients': userId } },
      { $unwind: '$activity' },
      { $match: { 'activity.recipients': userId } },
      { $sort: { 'activity.at': -1, 'activity._id': -1 } },
      { $limit: limit },
      { $project: { _id: '$activity._id', incident: '$_id', title: 1, action: '$activity.action', at: '$activity.at' } },
    ]),
    Comment.aggregate([
      { $match: { recipients: userId } },
      { $lookup: { from: Incident.collection.name, localField: 'incident', foreignField: '_id', as: 'ticket' } },
      { $unwind: '$ticket' },
      { $match: commentScope },
      { $sort: { createdAt: -1, _id: -1 } },
      { $limit: limit },
      { $project: { incident: 1, title: '$ticket.title', type: { $literal: 'comment' }, action: { $literal: 'New comment on the incident' }, at: '$createdAt' } },
    ]),
  ]);
  res.json([...activity, ...comments].sort((left, right) => right.at - left.at || String(right._id).localeCompare(String(left._id))).slice(0, limit));
}
