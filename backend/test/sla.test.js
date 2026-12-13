import assert from 'node:assert/strict';
import test from 'node:test';
import { deadlineFor, priorityFor, slaStatus } from '@resolveiq/shared/sla';

const HOUR = 3_600_000;

test('all valid impact and urgency pairs follow the documented matrix', () => {
  const expected = [
    ['Low', 'Low', 'Low', 'Low', 'Medium'],
    ['Low', 'Low', 'Medium', 'Medium', 'High'],
    ['Low', 'Medium', 'Medium', 'High', 'High'],
    ['Low', 'Medium', 'High', 'High', 'Critical'],
    ['Medium', 'High', 'High', 'Critical', 'Critical'],
  ];
  const hours = { Low: 72, Medium: 24, High: 8, Critical: 2 };
  for (let impact = 1; impact <= 5; impact++) {
    for (let urgency = 1; urgency <= 5; urgency++) {
      const priority = expected[impact - 1][urgency - 1];
      assert.deepEqual(priorityFor(impact, urgency), { score: impact * urgency, priority, hours: hours[priority] });
    }
  }
});

test('impact and urgency reject out-of-range and noninteger input', () => {
  for (const invalid of [0, 6, -1, 1.5, '3', null, undefined, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.throws(() => priorityFor(invalid, 5), RangeError);
    assert.throws(() => priorityFor(5, invalid), RangeError);
  }
});

test('deadlines preserve elapsed hours across dates and offset changes', () => {
  const start = '2026-03-07T18:00:00-05:00';
  assert.equal(deadlineFor(start, 72).toISOString(), '2026-03-10T23:00:00.000Z');
  assert.equal(deadlineFor(start, 24).toISOString(), '2026-03-08T23:00:00.000Z');
  assert.equal(deadlineFor(start, 8).toISOString(), '2026-03-08T07:00:00.000Z');
  assert.equal(deadlineFor(start, 2).toISOString(), '2026-03-08T01:00:00.000Z');
});

test('SLA risk, breach, and resolution use exact deadline boundaries', () => {
  const start = Date.UTC(2026, 0, 1);
  const slaDeadline = deadlineFor(start, 8);
  const incident = { slaDeadline, slaHours: 8 };
  assert.equal(slaStatus(incident, start + 6 * HOUR - 1), 'On Track');
  assert.equal(slaStatus(incident, start + 6 * HOUR), 'At Risk');
  assert.equal(slaStatus(incident, +slaDeadline - 1), 'At Risk');
  assert.equal(slaStatus(incident, +slaDeadline), 'Breached');
  assert.equal(slaStatus({ ...incident, resolvedAt: slaDeadline }, +slaDeadline + HOUR), 'Met');
  assert.equal(slaStatus({ ...incident, resolvedAt: new Date(+slaDeadline + 1) }), 'Breached');
});
