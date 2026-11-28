// Pure, deterministic scoring. The LLM never computes the score (testable, explainable).
const DAY = 86400000;

function scoreIssue({ issue, links = [], subtasks = [], now = Date.now() }) {
  const signals = [];
  let score = 0;
  const add = (pts, label, keys = []) => { score += pts; signals.push({ points: pts, label, keys }); };

  const blockers = links.filter(l => l.type === 'is blocked by' && !l.doneStatus);
  if (blockers.length) add(Math.min(40, 20 * blockers.length), `${blockers.length} unresolved blocking issue(s)`, blockers.map(b => b.key));

  const openSubs = subtasks.filter(s => !s.done);
  if (openSubs.length) add(Math.min(25, 8 * openSubs.length), `${openSubs.length} open subtask(s)`, openSubs.map(s => s.key));

  const idleDays = (now - Date.parse(issue.updated)) / DAY;
  if (idleDays > 14 && !issue.done) add(15, `No update for ${Math.floor(idleDays)} days`);

  if (!issue.assignee && !issue.done) add(10, 'Unassigned');
  if (issue.priority && /highest|blocker|critical/i.test(issue.priority) && !issue.done) add(10, `Priority ${issue.priority} still open`);
  if (issue.scopeChanges >= 3) add(10, `${issue.scopeChanges} description/summary edits (scope churn)`);
  if (issue.done) { score = 0; signals.length = 0; signals.push({ points: 0, label: 'Issue already done', keys: [issue.key] }); }

  score = Math.min(100, score);
  const verdict = score >= 50 ? 'HOLD' : score >= 25 ? 'SHIP WITH CARE' : 'SHIP';
  return { key: issue.key, summary: issue.summary, score, verdict, signals };
}

function sprintHealth(issues, now = Date.now()) {
  const done = issues.filter(i => i.done).length;
  const open = issues.filter(i => !i.done);
  const stale = open.filter(i => (now - Date.parse(i.updated)) / DAY > 7).map(i => i.key);
  const unassigned = open.filter(i => !i.assignee).map(i => i.key);
  const pct = issues.length ? Math.round((done / issues.length) * 100) : 0;
  return { total: issues.length, done, percentDone: pct, open: open.length, stale, unassigned };
}

module.exports = { scoreIssue, sprintHealth };
