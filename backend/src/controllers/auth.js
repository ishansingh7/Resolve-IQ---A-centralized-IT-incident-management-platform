import { ROLES } from '@resolveiq/shared/roles';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { hashPassword, normalizeEmail, requiredText, validPassword } from '../utils/validation.js';
import { HttpError } from '../utils/HttpError.js';

const DUMMY_HASH = '$2b$12$EJCqm65mPpzkrIBs23f5EO3vFAUsnuUL4nCyHUZiNpFQxbUDuTPGC';

function publicUser(user) {
  return { _id: user._id, name: user.name, email: user.email, role: user.role };
}

export function authControllers(secret) {
  function session(user) {
    return {
      user: publicUser(user),
      token: jwt.sign({ version: user.sessionVersion ?? 0 }, secret, { subject: String(user._id), expiresIn: '8h', issuer: 'resolveiq', algorithm: 'HS256' }),
    };
  }

  return {
    async register(req, res) {
      const name = requiredText(req.body?.name, 'Name', 80);
      const email = normalizeEmail(req.body?.email);
      const passwordHash = await hashPassword(req.body?.password);
      const user = new User({ name, email, passwordHash });
      user.activity.push({ actor: user._id, action: 'Registered as an employee', at: new Date() });
      await user.save();
      res.status(201).json(session(user));
    },
    async login(req, res) {
      const email = normalizeEmail(req.body?.email);
      const { password, role } = req.body;
      if (role !== undefined && !ROLES.includes(role)) throw new HttpError(400, 'Select a valid role.');
      const invalidLogin = role === undefined ? 'Email or password is incorrect.' : 'Email, password, or role is incorrect.';
      if (!validPassword(password)) throw new HttpError(401, invalidLogin);
      const user = await User.findOne({ email }).select('+passwordHash +sessionVersion');
      const matches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
      if (!user || user.active === false || !matches || (role !== undefined && role !== user.role)) throw new HttpError(401, invalidLogin);
      res.json(session(user));
    },
    async authenticate(req, _res, next) {
      const match = /^Bearer ([^\s]+)$/i.exec(req.get('authorization') ?? '');
      if (!match) throw new HttpError(401, 'Sign in to continue.');
      let claims;
      try {
        claims = jwt.verify(match[1], secret, { issuer: 'resolveiq', algorithms: ['HS256'] });
      } catch {
        throw new HttpError(401, 'Your session has expired or is invalid. Sign in again.');
      }
      if (!mongoose.isObjectIdOrHexString(claims.sub)) throw new HttpError(401, 'Invalid session.');
      req.user = await User.findById(claims.sub).select('+sessionVersion -activity');
      if (!req.user || req.user.active === false || (claims.version ?? 0) !== req.user.sessionVersion) {
        throw new HttpError(401, 'Your session has expired or is invalid. Sign in again.');
      }
      next();
    },
    me(req, res) {
      res.json(publicUser(req.user));
    },
    async updateProfile(req, res) {
      const name = requiredText(req.body?.name, 'Name', 80);
      const user = await User.findById(req.user._id).select('+passwordHash +sessionVersion');
      if (!user || user.active === false || user.sessionVersion !== req.user.sessionVersion) throw new HttpError(401, 'Sign in again to update your profile.');
      if (req.body.newPassword !== undefined) {
        if (!validPassword(req.body.currentPassword) || !await bcrypt.compare(req.body.currentPassword, user.passwordHash)) {
          throw new HttpError(400, 'Current password is incorrect.');
        }
        user.passwordHash = await hashPassword(req.body.newPassword);
        user.sessionVersion += 1;
      }
      if (name !== user.name || req.body.newPassword !== undefined) {
        user.name = name;
        user.activity.push({ actor: user._id, action: 'Updated personal profile', at: new Date() });
        await user.save();
      }
      res.json(session(user));
    },
  };
}

export function administratorOnly(req, _res, next) {
  if (req.user.role !== 'administrator') throw new HttpError(403, 'Administrator access required.');
  next();
}
