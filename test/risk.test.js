const test = require('node:test');
const assert = require('node:assert');
const { scoreIssue, sprintHealth } = require('../src/risk');

const now = Date.parse('2026-11-28');
const base = { key: 'P-1', summary: 's', updated: '2026-11-27', assignee: 'A', priority: 'Medium', done: false, scopeChanges: 0 };

test('clean issue ships', () => assert.equal(scoreIssue({ issue: base, now }).verdict, 'SHIP'));

test('blocker + open subtasks + stale holds', () => {
  const r = scoreIssue({
    issue: { ...base, updated: '2026-10-01' }, now,
    links: [{ type: 'is blocked by', key: 'P-2', doneStatus: false }],
    subtasks: [{ key: 'P-3', done: false }, { key: 'P-4', done: false }],
  });
  assert.equal(r.verdict, 'HOLD');
  assert.deepEqual(r.signals[0].keys, ['P-2']);
});

test('done issue scores 0', () => assert.equal(scoreIssue({ issue: { ...base, done: true }, now }).score, 0));

test('sprint health', () => {
  const h = sprintHealth([{ key: 'A', done: true, updated: '2026-11-27' }, { key: 'B', done: false, updated: '2026-11-01' }], now);
  assert.equal(h.percentDone, 50);
  assert.deepEqual(h.stale, ['B']);
  assert.deepEqual(h.unassigned, ['B']);
});
