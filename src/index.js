import api, { route } from '@forge/api';
import { scoreIssue, sprintHealth } from './risk';

const KEY_RE = /^[A-Z][A-Z0-9_]{1,19}-\d{1,7}$/;
const PROJ_RE = /^[A-Z][A-Z0-9_]{1,19}$/;
const fail = (msg) => ({ error: msg });
const isDone = (s) => s?.statusCategory?.key === 'done';

async function jira(path) {
  const res = await api.asUser().requestJira(path);
  if (!res.ok) throw new Error(`Jira ${res.status}`);
  return res.json();
}

// payload carries the action inputs. Authorisation is enforced by asUser(): the caller only sees what they may see.
export async function getReleaseRisk(payload) {
  const issueKey = String(payload.issueKey || '').toUpperCase().trim();
  if (!KEY_RE.test(issueKey)) return fail('Please give a valid Jira issue key like PROJ-123.');
  try {
    const d = await jira(route`/rest/api/3/issue/${issueKey}?fields=summary,status,assignee,priority,updated,issuelinks,subtasks&expand=changelog`);
    const f = d.fields;
    const scopeChanges = (d.changelog?.histories || []).filter(h => h.items.some(i => ['summary', 'description'].includes(i.field))).length;
    const issue = {
      key: d.key, summary: f.summary, updated: f.updated, assignee: f.assignee?.displayName,
      priority: f.priority?.name, done: isDone(f.status), scopeChanges,
    };
    const links = (f.issuelinks || []).filter(l => l.inwardIssue).map(l => ({
      type: l.type.inward, key: l.inwardIssue.key, doneStatus: isDone(l.inwardIssue.fields?.status),
    }));
    const subtasks = (f.subtasks || []).map(s => ({ key: s.key, done: isDone(s.fields?.status) }));
    return scoreIssue({ issue, links, subtasks });
  } catch (e) {
    return fail(`Could not read ${issueKey} (${e.message}). You may lack permission or it may not exist.`);
  }
}

export async function getSprintHealth(payload) {
  const projectKey = String(payload.projectKey || '').toUpperCase().trim();
  if (!PROJ_RE.test(projectKey)) return fail('Please give a valid Jira project key like PROJ.');
  try {
    const jql = `project = "${projectKey}" AND sprint in openSprints()`;
    const d = await jira(route`/rest/api/3/search/jql?jql=${jql}&fields=summary,status,assignee,updated&maxResults=100`);
    const issues = d.issues.map(i => ({
      key: i.key, updated: i.fields.updated, assignee: i.fields.assignee?.displayName, done: isDone(i.fields.status),
    }));
    if (!issues.length) return fail(`No open sprint issues found for ${projectKey}.`);
    return sprintHealth(issues);
  } catch (e) { return fail(`Could not read sprint for ${projectKey} (${e.message}).`); }
}

export async function findRelatedDocs(payload) {
  const issueKey = String(payload.issueKey || '').toUpperCase().trim();
  if (!KEY_RE.test(issueKey)) return fail('Please give a valid Jira issue key like PROJ-123.');
  try {
    const issue = await jira(route`/rest/api/3/issue/${issueKey}?fields=summary`);
    const words = issue.fields.summary.replace(/["\\]/g, ' ').split(/\s+/).filter(w => w.length > 3).slice(0, 5).join(' ');
    const cql = `type = page AND (text ~ "${issueKey}" OR text ~ "${words}")`;
    const res = await api.asUser().requestConfluence(route`/wiki/rest/api/search?cql=${cql}&limit=5`);
    if (!res.ok) throw new Error(`Confluence ${res.status}`);
    const j = await res.json();
    return { issueKey, docs: j.results.map(r => ({ title: r.title, url: (j._links?.base || '') + r.url, excerpt: r.excerpt?.slice(0, 160) })) };
  } catch (e) { return fail(`Could not search docs for ${issueKey} (${e.message}).`); }
}
