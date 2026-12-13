import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import test from 'node:test';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { connectDatabase } from '../src/config/database.js';
import { Comment } from '../src/models/Comment.js';
import { Incident } from '../src/models/Incident.js';
import { User } from '../src/models/User.js';
import { hashPassword } from '../src/utils/validation.js';

test('authenticated incident lifecycle, access control, and MongoDB persistence', { skip: !process.env.TEST_MONGODB_URI }, async t => {
  const dbName = `resolveiq_test_${randomUUID().replaceAll('-', '')}`;
  const uri = new URL(process.env.TEST_MONGODB_URI);
  uri.pathname = `/${dbName}`;
  const password = 'Test-only-password-42';
  const app = createApp(randomUUID());
  let server;

  t.after(async () => {
    try {
      if (server) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
      if (mongoose.connection.readyState === 1 && mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    } finally {
      await mongoose.disconnect();
    }
  });

  await connectDatabase(uri.href);
  assert.equal((await mongoose.connection.db.command({ ping: 1 })).ok, 1);
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const root = `http://127.0.0.1:${server.address().port}/api`;

  async function call(path, code, { method = 'GET', body, token } = {}) {
    const response = await fetch(root + path, {
      method,
      headers: { ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await response.json();
    assert.equal(response.status, code, `${method} ${path}: ${JSON.stringify(data)}`);
    return data;
  }

  function login(email, { value = password, role, code = 200 } = {}) {
    return call('/auth/login', code, { method: 'POST', body: { email, password: value, role } });
  }

  await t.test('register, reject duplicate email and privileges, and verify login', async () => {
    assert.deepEqual(await call('/health', 200), { status: 'ok' });
    await call('/incidents', 401);
    const reporter = { name: 'Employee One', email: 'employee@example.test', password, role: 'administrator' };
    const session = await call('/auth/register', 201, { method: 'POST', body: reporter });
    assert.equal(session.user.role, 'employee');
    assert.equal(session.user.passwordHash, undefined);
    await call('/auth/register', 409, { method: 'POST', body: { ...reporter, email: 'Employee@example.test' } });
    await call('/auth/register', 400, { method: 'POST', body: { ...reporter, email: 'broken' } });
    await login(reporter.email, { value: 'Wrong-password-42', role: 'employee', code: 401 });
    await login('unknown@example.test', { role: 'employee', code: 401 });
    const mismatch = await login(reporter.email, { role: 'administrator', code: 401 });
    assert.deepEqual(mismatch, { message: 'Email, password, or role is incorrect.' });
    await login(reporter.email, { role: 'unknown', code: 400 });
    assert.equal((await login(reporter.email)).user.role, 'employee');
    assert.equal((await call('/auth/me', 200, { token: session.token })).email, reporter.email);
  });

  await t.test('validate incident input, enforce scopes, and preserve the SLA from assignment through reopening', async () => {
    const employee = await login('employee@example.test', { role: 'employee' });
    const other = await call('/auth/register', 201, { method: 'POST', body: { name: 'Employee Two', email: 'second@example.test', password } });
    const passwordHash = await hashPassword(password);
    const [administrator, engineer] = await User.create([
      { name: 'Administrator', email: 'admin@example.test', role: 'administrator', passwordHash },
      { name: 'Engineer', email: 'engineer@example.test', role: 'engineer', passwordHash },
    ]);
    const admin = await login(administrator.email, { role: 'administrator' });
    const staff = await login(engineer.email, { role: 'engineer' });

    await call('/engineers', 403, { token: employee.token });
    assert.equal((await call('/engineers', 200, { token: admin.token })).length, 1);
    const input = { title: 'VPN outage', description: 'The VPN disconnects.', category: 'Network', impact: 5, urgency: 5 };
    await call('/incidents', 400, { method: 'POST', body: { ...input, impact: 0 }, token: employee.token });
    await call('/incidents', 403, { method: 'POST', body: input, token: staff.token });
    const incident = await call('/incidents', 201, { method: 'POST', body: input, token: employee.token });
    const path = `/incidents/${incident._id}`;
    const deadline = incident.slaDeadline;
    assert.equal(incident.priority, 'Critical');
    assert.equal(new Date(deadline) - new Date(incident.createdAt), 2 * 3_600_000);
    assert.equal((await call('/incidents', 200, { token: other.token })).length, 0);
    await call(path, 404, { token: other.token });
    await call(`${path}/comments`, 404, { token: other.token });
    await call(`${path}/comments`, 404, { method: 'POST', body: { body: 'Unrelated message' }, token: other.token });
    await call(path, 404, { token: staff.token });
    await call(`${path}/comments`, 404, { method: 'POST', body: { body: 'Unassigned message' }, token: staff.token });
    await call(`${path}/assignment`, 403, { method: 'PATCH', body: { assignee: String(engineer._id) }, token: employee.token });
    await call(`${path}/assignment`, 400, { method: 'PATCH', body: { assignee: String(administrator._id) }, token: admin.token });
    const assigned = await call(`${path}/assignment`, 200, { method: 'PATCH', body: { assignee: String(engineer._id) }, token: admin.token });
    assert.equal(assigned.assignee._id, String(engineer._id));
    assert.equal(assigned.slaDeadline, deadline);

    const comment = await call(`${path}/comments`, 201, { method: 'POST', body: { body: 'Investigating VPN logs.' }, token: staff.token });
    assert.equal(await Comment.countDocuments({ _id: comment._id, incident: incident._id }), 1);
    assert.equal((await call(`${path}/comments`, 200, { token: employee.token }))[0].body, comment.body);
    const [notice] = await call('/notifications', 200, { token: employee.token });
    assert.equal(notice.type, 'comment');
    assert.equal(notice.incident, incident._id);

    const reply = await call(`${path}/comments`, 201, { method: 'POST', body: { body: 'The disconnect happened again.' }, token: employee.token });
    const thread = await call(`${path}/comments`, 200, { token: staff.token });
    assert.deepEqual(thread.map(item => item.body), [comment.body, reply.body]);
    assert.deepEqual(thread.map(item => item.author.role), ['engineer', 'employee']);
    assert.ok((await call('/notifications', 200, { token: staff.token })).some(item => item._id === reply._id && item.type === 'comment'));
    assert.equal((await call('/notifications', 200, { token: other.token })).length, 0);

    const transition = (status, token, code, resolution) => call(`${path}/status`, code, { method: 'PATCH', body: { status, resolution }, token });
    await transition('Resolved', staff.token, 409, 'Premature');
    await transition('In Progress', employee.token, 409);
    assert.equal((await transition('In Progress', staff.token, 200)).slaDeadline, deadline);
    await transition('Resolved', staff.token, 400);
    const resolved = await transition('Resolved', staff.token, 200, 'Replaced the gateway configuration.');
    assert.equal(resolved.slaStatus, 'Met');
    assert.equal((await transition('Closed', employee.token, 200)).resolvedAt, resolved.resolvedAt);
    assert.equal((await call('/notifications', 200, { token: employee.token }))[0].action, 'Changed status to Resolved');
    const reopened = await transition('Reopened', employee.token, 200);
    assert.equal(reopened.resolvedAt, null);
    assert.equal(reopened.slaDeadline, deadline);
    assert.equal((await call('/notifications', 200, { token: staff.token }))[0].action, 'Changed status to Reopened');

    const persisted = await Incident.findById(incident._id).lean();
    assert.equal(persisted.status, 'Reopened');
    assert.equal(persisted.slaDeadline.toISOString(), deadline);
    assert.equal(persisted.activity.length, 6);
  });

  await t.test('manage staff access, update profile, and apply SLA policies to new incidents', async () => {
    const admin = await login('admin@example.test', { role: 'administrator' });
    const employee = await login('employee@example.test', { role: 'employee' });
    const newUser = { name: 'Managed IT Engineer', email: 'managed@example.test', role: 'engineer', password };
    const targets = { Low: 96, Medium: 36, High: 12, Critical: 3 };
    await call('/admin/users', 403, { method: 'POST', body: newUser, token: employee.token });
    await call('/admin/audit', 403, { token: employee.token });
    await call('/admin/sla-policies', 403, { method: 'PUT', body: { targets }, token: employee.token });
    await call('/admin/users', 400, { method: 'POST', body: { ...newUser, role: 'administrator' }, token: admin.token });
    const managed = await call('/admin/users', 201, { method: 'POST', body: newUser, token: admin.token });
    const roster = await call('/admin/users', 200, { token: admin.token });
    assert.equal(roster.find(user => user._id === managed._id).role, 'engineer');
    assert.equal(roster.some(user => 'passwordHash' in user), false);

    const engineerSession = await login(newUser.email, { role: 'engineer' });
    const changeAccount = (id, body, code = 200) => call(`/admin/users/${id}`, code, { method: 'PATCH', body, token: admin.token });
    await changeAccount(admin.user._id, { active: false }, 403);
    await changeAccount(managed._id, { active: false });
    await call('/auth/me', 401, { token: engineerSession.token });
    await login(newUser.email, { role: 'engineer', code: 401 });
    assert.ok(!(await call('/engineers', 200, { token: admin.token })).some(user => user._id === managed._id));
    await changeAccount(managed._id, { active: true, role: 'employee' });
    await call('/auth/me', 401, { token: engineerSession.token });
    const restored = await login(newUser.email, { role: 'employee' });

    const newPassword = 'Another-test-password-42';
    await call('/auth/me', 400, { method: 'PATCH', body: { name: 'Updated Employee', currentPassword: 'Incorrect', newPassword }, token: restored.token });
    const profile = await call('/auth/me', 200, { method: 'PATCH', body: { name: 'Updated Employee', currentPassword: password, newPassword }, token: restored.token });
    assert.equal(profile.user.name, 'Updated Employee');
    await call('/auth/me', 401, { token: restored.token });
    assert.equal((await call('/auth/me', 200, { token: profile.token })).role, 'employee');

    await call('/admin/sla-policies', 400, { method: 'PUT', body: { targets: { ...targets, Critical: 0 } }, token: admin.token });
    await call('/admin/sla-policies', 200, { method: 'PUT', body: { targets }, token: admin.token });
    const policies = await call('/sla-policies', 200, { token: employee.token });
    assert.equal(policies.find(policy => policy.priority === 'Critical').hours, 3);
    const ticket = await call('/incidents', 201, { method: 'POST', body: {
      title: 'New critical incident', description: 'Verify the new SLA target.', category: 'Network', impact: 5, urgency: 5,
    }, token: employee.token });
    assert.equal(new Date(ticket.slaDeadline) - new Date(ticket.createdAt), 3 * 3_600_000);
    assert.equal((await Incident.findOne({ title: 'VPN outage' })).slaHours, 2);

    const audit = await call('/admin/audit', 200, { token: admin.token });
    assert.ok(audit.some(entry => entry.type === 'SLA policy' && entry.actor.name === 'Administrator'));
    assert.ok(audit.some(entry => entry.type === 'Account' && entry.action.includes('deactivated')));
    assert.ok(audit.some(entry => entry.type === 'Incident' && entry.subject === ticket.title));
  });

  await t.test('recommend the lightest active workload and allow a manual override', async () => {
    const { token } = await login('admin@example.test');
    const roster = () => call('/engineers', 200, { token });
    const [original] = await roster();
    assert.equal(original.workloadPoints, 5); // Reopened critical VPN incident
    const passwordHash = await hashPassword(password);
    const [priya, rahul] = await User.create(['Priya', 'Rahul'].map(name => ({
      name, role: 'engineer', email: name.toLowerCase() + '@example.test', passwordHash,
    })));
    assert.deepEqual((await roster()).map(e => [e.name, e.recommended]), [
      ['Priya', true], ['Rahul', false], ['Engineer', false],
    ]);

    const reporter = await User.findOne({ role: 'employee' });
    const ticket = (assignee, priority, status) => ({
      title: 'Workload test', description: 'Test incident', category: 'Other',
      reporter: reporter._id, assignee, impact: 1, urgency: 1, score: 1,
      priority, status, slaHours: 2, slaDeadline: new Date(),
    });
    await Incident.create([
      ticket(priya, 'Low', 'Open'), ticket(priya, 'High', 'In Progress'),
      ticket(priya, 'Critical', 'Resolved'), ticket(priya, 'High', 'Closed'),
      ticket(rahul, 'Medium', 'Open'), ticket(rahul, 'Critical', 'Open'),
    ]);
    assert.deepEqual((await roster()).map(e => [e.name, e.activeIncidents, e.workloadPoints, e.recommended]), [
      ['Priya', 2, 4, true], ['Engineer', 1, 5, false], ['Rahul', 2, 7, false],
    ]);
    const unassigned = await Incident.findOne({ title: 'New critical incident' });
    assert.equal(unassigned.assignee, null);
    const assign = assignee => call('/incidents/' + unassigned._id + '/assignment', 200, {
      method: 'PATCH', body: { assignee }, token,
    });
    await assign(rahul._id);
    assert.equal((await roster()).find(e => e.name === 'Rahul').workloadPoints, 12);
    await assign(priya._id);
    assert.deepEqual((await roster()).map(e => [e.name, e.workloadPoints, e.recommended]), [
      ['Engineer', 5, true], ['Rahul', 7, false], ['Priya', 9, false],
    ]);
  });
});
