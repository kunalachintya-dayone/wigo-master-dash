// Reads Shiva's rider app progress from the WIGOAPP repo and merges it into data.json.
// Shared by the Vercel function (api/app.js), the browser (app.js) and the tests.
//
// WIGOAPP has no milestone register, so progress is read from what the repo does record:
//   README.md "Full Build Status"   screen counts per workflow (WF 01, WF 02), the status tables
//                                   (vendor adapters; or payment scenarios, payment capabilities and
//                                   HEXUP capabilities) and the open or next-steps list
//   commit history on the branch    recent work, shown as it lands
// Each workflow and each table row is one unit. Real or complete is built, conditionally real, partly
// real or actively being built is in progress, blocked on someone is blocked, anything else is not
// started. Both README layouts are read: the November one (workflow bullets and an Adapter table) and
// the December one (workflow sections and Scenario / Capability tables).

import { markdownTables } from './register.js';

const plain = (s) => String(s || '').replace(/\*\*/g, '').replace(/`/g, '').replace(/\s+/g, ' ').trim();

const workflowUnit = (title, done, total) => ({
  id: plain(title).split(/\s+/).slice(0, 2).join(' '),
  title: plain(title),
  kind: 'workflow',
  done,
  total,
  status: total && done >= total ? 'built' : done > 0 ? 'in_progress' : 'not_started',
  status_text: `${done} of ${total} screens real`,
});

/**
 * Workflow screen counts from sections like "## Section 2 — WF 01 Onboarding (unchanged)" whose body has
 * "### Buy onboarding — 15 / 15 screens" lines (added up) or "All 31 screens remain real".
 */
export function parseWorkflowSections(md) {
  const lines = String(md || '').split(/\r?\n/);
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const h = /^#{1,3}\s+(?:Section\s+\d+\s*[—:-]\s*)?(WF\s*\d+.*)$/i.exec(lines[i].trim());
    if (!h) continue;
    const level = (/^#+/.exec(lines[i].trim()) || [''])[0].length;
    const body = [];
    for (let j = i + 1; j < lines.length; j++) {
      const m = /^(#+)\s/.exec(lines[j].trim());
      if ((m && m[1].length <= level) || /^---+$/.test(lines[j].trim())) break;
      body.push(lines[j]);
    }
    const text = body.join('\n');
    let done = 0;
    let total = 0;
    const re = /(\d+)\s*\/\s*(\d+)\s+screens/gi;
    let m;
    while ((m = re.exec(text))) {
      done += Number(m[1]);
      total += Number(m[2]);
    }
    if (!total) {
      const all = /\ball\s+(\d+)\s+screens\b[^.\n]*\breal\b/i.exec(text);
      if (all) done = total = Number(all[1]);
    }
    if (!total) continue;
    const title = plain(h[1]).replace(/\s*\((?:unchanged|updated|new)[^)]*\)\s*$/i, '');
    out.push(workflowUnit(title, done, total));
  }
  return out;
}

/** Workflow screen counts from lines like "- **WF 01 Onboarding (Buy + Rent): 23 / 23 screens, fully real**". */
export function parseWorkflows(md) {
  const out = [];
  const re = /^[-*]\s+\*\*(WF\s*\d+[^:*\n]*?):\s*(\d+)\s*\/\s*(\d+)\s+screens/gim;
  let m;
  while ((m = re.exec(String(md || '')))) {
    out.push(workflowUnit(m[1], Number(m[2]), Number(m[3])));
  }
  return out.length ? out : parseWorkflowSections(md);
}

/** Map an adapter's status cell and detail text to a dashboard status. */
export function adapterStatus(statusText, detail = '') {
  const s = plain(statusText).toLowerCase();
  const d = plain(detail).toLowerCase();
  if (/^(real|upgraded)\b/.test(s)) return 'built';
  if (/conditionally/.test(s) || /in-progress|in progress/.test(`${s} ${d}`)) return 'in_progress';
  if (/\bblocked on\b|\bpending\b/.test(d)) return 'blocked';
  return 'not_started';
}

/** The vendor adapter table: one unit per row. */
export function parseAdapters(md) {
  const table = markdownTables(md).find((t) => /^adapter$/i.test(plain(t.header[0])));
  if (!table) return [];
  return table.rows.map((r, i) => {
    const [name, status, detail] = r.map(plain);
    return {
      id: `A${i + 1}`,
      title: name.replace(/\s*\(.*$/, '').trim(),
      kind: 'adapter',
      status: adapterStatus(status, detail),
      status_text: status,
      detail: detail || null,
    };
  });
}

/**
 * Map a status cell from the December tables to a dashboard status, or null for a row that is not WIGO
 * work at all (for example "Correctly unsupported, not a WIGO gap").
 */
export function capabilityStatus(statusText) {
  const s = plain(statusText).toLowerCase();
  if (/unsupported|not a wigo gap|not applicable/.test(s)) return null;
  if (/^(not implemented|not performed|not started|none\b)/.test(s)) return 'not_started';
  if (/^blocked\b/.test(s)) return 'blocked';
  if (/^(complete|real|upgraded|done)\b/.test(s)) return 'built';
  if (/conditionally|partial|partly|logic real|logic correct|scope only|in progress|in-progress|still needed|fake-only/.test(s)) return 'in_progress';
  return 'not_started';
}

const KIND_FOR = [
  [/scenario/i, 'payment', 'P'],
  [/hexup|hardware/i, 'hardware', 'H'],
  [/payment|infrastructure/i, 'capability', 'C'],
];

/**
 * The December status tables: every table with a Status column whose rows are a numbered scenario ("#",
 * "Scenario") or a capability ("Capability"). The section heading above a table names its kind. A
 * capability row that points at a payment scenario ("Real (Scenario 1)", "see Section 5, Scenario 4") is
 * skipped, because that scenario is already its own unit.
 */
export function parseCapabilityTables(md) {
  const lines = String(md || '').split(/\r?\n/);
  const out = [];
  const counters = {};
  let heading = '';
  let header = null;
  for (const raw of lines) {
    const line = raw.trim();
    const h = /^#{1,3}\s+(.*)$/.exec(line);
    if (h) {
      heading = h[1];
      header = null;
      continue;
    }
    if (!line.startsWith('|')) {
      header = null;
      continue;
    }
    const cells = line.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => plain(c));
    if (cells.every((c) => /^:?-{2,}:?$/.test(c) || c === '')) continue;
    if (!header) {
      header = cells.map((c) => c.toLowerCase());
      continue;
    }
    const statusCol = header.indexOf('status');
    const first = header[0];
    if (statusCol === -1 || !/^(#|scenario|capability)$/.test(first)) continue;
    const titleCol = first === '#' ? header.indexOf('scenario') : 0;
    if (titleCol === -1) continue;
    const status = capabilityStatus(cells[statusCol]);
    if (!status) continue;
    const isScenario = first === '#' || first === 'scenario';
    if (!isScenario && (/\bscenario\s+\d+/i.test(cells[statusCol]) || cells.some((c) => /\bsee section\s+\d+,\s*scenario\s+\d+/i.test(c)))) continue;
    const [, kind, prefix] = (isScenario ? KIND_FOR[0] : KIND_FOR.find(([re]) => re.test(heading))) || [null, 'capability', 'C'];
    counters[prefix] = (counters[prefix] || 0) + 1;
    const extra = header
      .map((name, i) => (i !== titleCol && i !== statusCol && i !== 0 && cells[i] && /dependency|evidence|where/.test(name) ? cells[i] : null))
      .filter((c) => c && !/^none\b/i.test(c));
    out.push({
      id: isScenario && /^\d+$/.test(cells[0]) ? `S${cells[0]}` : `${prefix}${counters[prefix]}`,
      title: cells[titleCol],
      kind,
      status,
      status_text: cells[statusCol],
      detail: extra.length ? extra.join('. ') : null,
    });
  }
  return out;
}

/** The "Recommended next steps" numbered list, without struck-through (done) items. */
export function parseNextSteps(md) {
  const lines = String(md || '').split(/\r?\n/);
  const start = lines.findIndex((l) => /recommended next steps/i.test(l));
  if (start === -1) return [];
  const out = [];
  for (const raw of lines.slice(start + 1)) {
    const line = raw.trim();
    if (/^#{1,6}\s/.test(line) || /^---+$/.test(line)) break;
    const m = /^\d+\.\s+(.+)$/.exec(line);
    if (!m || /^~~/.test(m[1])) continue;
    let t = plain(m[1].replace(/~~.*?~~/g, '')).split(/\s+[—–]\s+|\s+-\s+|\.\s/)[0].replace(/\.$/, '');
    if (t.length > 140) t = t.slice(0, 139).trimEnd() + '…';
    if (t) out.push(t);
  }
  return out;
}

/** The numbered "still genuinely open" list: titles only. */
export function parseOpen(md) {
  const text = String(md || '');
  const start = text.search(/^#+\s.*still genuinely open/im);
  if (start === -1) return [];
  const rest = text.slice(start).split(/\r?\n/).slice(1);
  const out = [];
  for (const line of rest) {
    if (/^#{1,6}\s/.test(line)) break;
    const m = /^\d+\.\s+\*\*(.+?)\*\*/.exec(line.trim());
    if (m) out.push(plain(m[1]).replace(/\s+[—-]\s*$/, ''));
  }
  return out;
}

/** Everything the README says, as { units, open }. */
export function parseReadme(md) {
  const open = parseOpen(md);
  return {
    units: [...parseWorkflows(md), ...parseAdapters(md), ...parseCapabilityTables(md)],
    open: open.length ? open : parseNextSteps(md),
  };
}

/** The last few commits, newest first, as plain rows. */
export function recentCommits(commits, n = 12) {
  return (commits || []).slice(0, n).map((c) => ({
    sha: c.sha,
    short: String(c.sha || '').slice(0, 7),
    subject: String((c.commit && c.commit.message) || '').split('\n')[0],
    date: (c.commit && c.commit.author && c.commit.author.date) || null,
    url: c.html_url || null,
    branch: c.branch || null,
  }));
}

const commitDate = (c) => (c && c.commit && ((c.commit.committer && c.commit.committer.date) || (c.commit.author && c.commit.author.date))) || '';

/**
 * Commits from several branches as one list, newest first. A commit on more than one branch is kept
 * once, labelled with the first branch given (pass the main branch first, so shared history stays "main").
 */
export function mergeBranchCommits(lists) {
  const seen = new Map();
  for (const { branch, commits } of lists || []) {
    for (const c of commits || []) if (c && c.sha && !seen.has(c.sha)) seen.set(c.sha, { ...c, branch });
  }
  return [...seen.values()].sort((a, b) => commitDate(b).localeCompare(commitDate(a)));
}

/**
 * Merge the live read over data.json -> app. The live units replace the saved ones, each linked to the
 * README at the commit it was read from (that is its evidence). Everything else in `app` stays as written.
 */
export function mergeApp(data, live) {
  if (!live || !live.source || live.error || !Array.isArray(live.units) || !live.units.length) return data;
  const base = data.app || {};
  const readme = `https://github.com/${live.source.repo}/blob/${live.source.sha}/${live.source.file}`;
  const day = live.source.date ? live.source.date.slice(0, 10) : null;
  return {
    ...data,
    app: {
      ...base,
      units: live.units.map((u) => ({ ...u, evidence: readme, updated_on: day, live: true })),
      open: live.open || [],
      recent: live.recent || [],
      live: live.source,
    },
  };
}
