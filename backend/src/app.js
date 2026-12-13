import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createApiRouter } from './routes/api.js';
import { HttpError } from './utils/HttpError.js';

export function createApp(secret) {
  if (!secret || Buffer.byteLength(secret, 'utf8') < 32) throw new Error('Set JWT_SECRET to at least 32 bytes.');

  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    next();
  });
  app.use('/api', createApiRouter(secret));

  const dist = fileURLToPath(new URL('../../frontend/dist/', import.meta.url));
  if (existsSync(dist)) {
    app.use(express.static(dist));
    app.get(['/login', '/register'], (_req, res) => res.sendFile(join(dist, 'index.html')));
  }

  app.use((error, _req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.code === 11000) return res.status(409).json({ message: 'That email is already registered.' });
    if (error.name === 'VersionError') return res.status(409).json({ message: 'This record has changed. Reload it and try again.' });
    if (error.name === 'ValidationError') return res.status(400).json({ message: error.message });
    if (error.type === 'entity.parse.failed') return res.status(400).json({ message: 'Request body must be valid JSON.' });
    if (error.type === 'entity.too.large') return res.status(413).json({ message: 'Request body is too large.' });
    if (error instanceof HttpError) return res.status(error.status).json({ message: error.message });
    console.error(error);
    return res.status(500).json({ message: 'An unexpected error occurred.' });
  });
  return app;
}
