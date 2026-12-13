import express from 'express';
import { createUser, listAudit, listUsers, updateUser } from '../controllers/administration.js';
import { administratorOnly, authControllers } from '../controllers/auth.js';
import {
  addComment, assignIncident, createIncident, getIncident, listComments,
  listEngineers, listIncidents, listNotifications, updateStatus,
} from '../controllers/incidents.js';
import { HttpError } from '../utils/HttpError.js';
import { getPolicies, updatePolicies } from '../controllers/slaPolicies.js';

export function createApiRouter(secret) {
  const api = express.Router();
  const auth = authControllers(secret);

  api.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  api.use(express.json({ limit: '24kb' }));
  api.get('/health', (_req, res) => res.json({ status: 'ok' }));
  api.post('/auth/register', auth.register);
  api.post('/auth/login', auth.login);
  api.use(auth.authenticate);
  api.route('/auth/me').get(auth.me).patch(auth.updateProfile);
  api.get('/engineers', administratorOnly, listEngineers);
  api.get('/sla-policies', getPolicies);
  api.use('/admin', administratorOnly);
  api.route('/admin/users').get(listUsers).post(createUser);
  api.patch('/admin/users/:id', updateUser);
  api.put('/admin/sla-policies', updatePolicies);
  api.get('/admin/audit', listAudit);
  api.get('/notifications', listNotifications);
  api.route('/incidents').get(listIncidents).post(createIncident);
  api.get('/incidents/:id', getIncident);
  api.patch('/incidents/:id/assignment', administratorOnly, assignIncident);
  api.patch('/incidents/:id/status', updateStatus);
  api.route('/incidents/:id/comments').get(listComments).post(addComment);
  api.use((_req, _res, next) => next(new HttpError(404, 'API route not found.')));
  return api;
}
