#!/usr/bin/env node
// vibe-checkpoint performs mechanical context persistence checks.
// Usage: node .vibe/harness/scripts/vibe-checkpoint.mjs [--json] [--auto-refresh] [--precompact-hook]

import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

function readHookInput() {
  if (process.stdin.isTTY) {
    return null;
  }

  try {
    const raw = readFileSync(0, 'utf8').trim();
    if (!raw) {
      return null;
    }

    const input = JSON.parse(raw);
    return input && typeof input === 'object' ? input : null;
  } catch {
    return null;
  }
}

const HOOK_INPUT = readHookInput();
const PRECOMPACT_HOOK_MODE = process.argv.includes('--precompact-hook')
  || HOOK_INPUT?.hook_event_name === 'PreCompact';
const vibeHarnessHooks = process.env.VIBE_HARNESS_HOOKS?.trim().toLowerCase();
if (vibeHarnessHooks === 'off' || vibeHarnessHooks === '0' || vibeHarnessHooks === 'false') {
  if (!PRECOMPACT_HOOK_MODE) {
    console.log(`[vibe] harness hooks disabled (VIBE_HARNESS_HOOKS=${vibeHarnessHooks})`);
  }
  process.exit(0);
}

const hookProjectDir = process.env.CLAUDE_PROJECT_DIR?.trim()
  || (typeof HOOK_INPUT?.cwd === 'string' ? HOOK_INPUT.cwd.trim() : '');
if (PRECOMPACT_HOOK_MODE && hookProjectDir) {
  process.chdir(hookProjectDir);
}

const JSON_MODE = process.argv.includes('--json');
const AUTO_REFRESH = process.argv.includes('--auto-refresh');
const results = [];
const MAX_HANDOFF_BYTES = Number.parseInt(process.env.VIBE_HANDOFF_MAX_BYTES ?? '', 10) || 96 * 1024;
const MAX_HANDOFF_LINES = Number.parseInt(process.env.VIBE_HANDOFF_MAX_LINES ?? '', 10) || 1200;
const MIN_DOC_BYTES = Number.parseInt(process.env.VIBE_DOC_MIN_BYTES ?? '', 10) || 64;
const DOC_INTEGRITY_FIXED = ['CLAUDE.md', 'AGENTS.md', 'GEMINI.md', '.vibe/agent/_common-rules.md'];

function record(id, ok, detail) {
  results.push({ id, ok, detail });
}

function sh(cmd, opts = {}) {
  return execSync(cmd, { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', ...opts }).trim();
}

function parseIso(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    return null;
  }

  const time = Date.parse(value);
  return Number.isNaN(time) ? null : new Date(time);
}

function getLastCommitDate() {
  try {
    const value = sh('git log -1 --format=%cI');
    return parseIso(value);
  } catch {
    return null;
  }
}

const handoffPath = resolve('.vibe/agent/handoff.md');
const sessionLogPath = resolve('.vibe/agent/session-log.md');
const statusPath = resolve('.vibe/agent/sprint-status.json');
const snapshotPath = resolve('.vibe/runs/precompact-snapshot.md');

function getHandoffFreshness(status, lastCommit) {
  const updatedAt = parseIso(status?.handoff?.updatedAt);
  const mtime = statSync(handoffPath).mtime;
  const freshest = [updatedAt, mtime]
    .filter(Boolean)
    .sort((a, b) => b.getTime() - a.getTime())[0] ?? null;
  const recentCutoff = Date.now() - (30 * 60 * 1000);
  const freshByTime = freshest ? freshest.getTime() >= recentCutoff : false;
  const freshByCommit = freshest && lastCommit ? freshest.getTime() >= lastCommit.getTime() : false;
  const updatedAtText = updatedAt ? updatedAt.toISOString() : String(status?.handoff?.updatedAt ?? 'n/a');
  const mtimeText = mtime.toISOString();
  const lastCommitText = lastCommit ? lastCommit.toISOString() : 'n/a';
  const detail = `updatedAt=${updatedAtText}, mtime=${mtimeText}, lastCommit=${lastCommitText}`;

  return {
    fresh: Boolean(freshByTime || freshByCommit),
    freshest,
    detail: freshByTime || freshByCommit ? detail : `handoff stale: ${detail}`,
  };
}

// The snapshot used to be spliced into handoff.md and to bump
// sprint-status handoff.updatedAt, which left two tracked files dirty after every
// compaction and made handoff.fresh pass on its own. It now goes to the git-ignored run
// folder, so tracked state changes only when someone writes the narrative.
function runAutoRefresh() {
  try {
    const g = (cmd) => {
      try {
        return sh(cmd);
      } catch {
        return '';
      }
    };
    if (g('git rev-parse --is-inside-work-tree') !== 'true') {
      return;
    }

    const porcelain = g('git status --porcelain').split(/\r?\n/).filter(Boolean);
    const recentCommits = g('git log -5 --format=%h%x09%s')
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => `- ${line.replace('\t', ' ')}`);
    const lines = [
      '# PreCompact git snapshot',
      '',
      'Mechanical snapshot only; the narrative lives in .vibe/agent/handoff.md.',
      `Captured: ${new Date().toISOString()}`,
      `Branch: ${g('git rev-parse --abbrev-ref HEAD') || 'n/a'} @ ${(g('git log -1 --format=%h%x09%s') || 'n/a').replace('\t', ' ')}`,
      `Uncommitted: ${porcelain.length} file(s)`,
      ...porcelain.slice(0, 20).map((line) => `- ${line}`),
      ...(porcelain.length > 20 ? [`- ... +${porcelain.length - 20} more`] : []),
      `Staged: ${g('git diff --cached --shortstat') || 'none'}; Unstaged: ${g('git diff --shortstat') || 'none'}`,
      'Recent commits:',
      ...(recentCommits.length > 0 ? recentCommits : ['- n/a']),
    ];
    mkdirSync(dirname(snapshotPath), { recursive: true });
    writeFileSync(snapshotPath, `${lines.join('\n')}\n`, 'utf8');
  } catch {
  }
}

function describeAge(date) {
  if (!date) {
    return 'unknown';
  }
  const hours = Math.floor((Date.now() - date.getTime()) / (60 * 60 * 1000));
  return hours < 48 ? `${hours}h ago` : `${Math.floor(hours / 24)}d ago`;
}

function getDocIntegrityTargets() {
  try {
    if (sh('git rev-parse --is-inside-work-tree') === 'true') {
      const tracked = sh('git ls-files -- CLAUDE.md AGENTS.md GEMINI.md .vibe/agent/_common-rules.md "docs/context/*.md"')
        .split(/\r?\n/)
        .filter(Boolean)
        .filter((file) => existsSync(resolve(file)));
      return { degraded: false, targets: tracked };
    }
  } catch {
  }

  const contextDir = resolve('docs/context');
  let contextDocs = [];
  try {
    contextDocs = existsSync(contextDir)
      ? readdirSync(contextDir, { withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
        .map((entry) => `docs/context/${entry.name}`)
      : [];
  } catch {
  }

  return {
    degraded: true,
    targets: [
      ...DOC_INTEGRITY_FIXED.filter((file) => existsSync(resolve(file))),
      ...contextDocs,
    ],
  };
}

if (AUTO_REFRESH) {
  runAutoRefresh();
}

record('handoff.exists', existsSync(handoffPath), existsSync(handoffPath) ? handoffPath : `missing: ${handoffPath}`);
record('session-log.exists', existsSync(sessionLogPath), existsSync(sessionLogPath) ? sessionLogPath : `missing: ${sessionLogPath}`);

let status = null;
let statusOk = false;
let handoffFreshest = null;
let handoffOverBudget = null;
let sessionLogLastDate = null;
try {
  if (!existsSync(statusPath)) {
    record('status.exists', false, `missing: ${statusPath}`);
  } else {
    status = JSON.parse(readFileSync(statusPath, 'utf8'));
    statusOk = true;
    record('status.exists', true, statusPath);
  }
} catch (e) {
  record('status.exists', false, `${statusPath}: ${e.message}`);
}

try {
  if (!existsSync(handoffPath)) {
    record('handoff.fresh', false, `handoff missing: ${handoffPath}`);
  } else if (!statusOk) {
    record('handoff.fresh', false, 'sprint-status.json unavailable for freshness check');
  } else {
    const lastCommit = getLastCommitDate();
    const { fresh, freshest, detail } = getHandoffFreshness(status, lastCommit);
    handoffFreshest = freshest;
    record('handoff.fresh', fresh, detail);
  }
} catch (e) {
  record('handoff.fresh', false, e.message);
}

try {
  if (!existsSync(handoffPath)) {
    record('handoff.budget', false, `handoff missing: ${handoffPath}`);
  } else {
    const content = readFileSync(handoffPath, 'utf8');
    const bytes = Buffer.byteLength(content, 'utf8');
    const lines = content.split(/\r?\n/).length;
    const ok = bytes <= MAX_HANDOFF_BYTES && lines <= MAX_HANDOFF_LINES;
    const size = `bytes=${bytes}/${MAX_HANDOFF_BYTES}, lines=${lines}/${MAX_HANDOFF_LINES}`;
    handoffOverBudget = ok ? null : size;
    record(
      'handoff.budget',
      ok,
      ok
        ? size
        : `handoff too large for active context: ${size}. Archive old history and keep only current state, verification, risks, and restart steps.`,
    );
  }
} catch (e) {
  record('handoff.budget', false, e.message);
}

try {
  const { degraded, targets } = getDocIntegrityTargets();
  const failures = [];
  for (const file of targets) {
    try {
      const content = readFileSync(resolve(file), 'utf8');
      const bytes = Buffer.byteLength(content, 'utf8');
      if (content.trim() === '') {
        failures.push(`${file}: empty`);
      } else if (bytes < MIN_DOC_BYTES) {
        failures.push(`${file}: below threshold (${bytes}/${MIN_DOC_BYTES} bytes)`);
      }
    } catch (e) {
      failures.push(`${file}: read error (${e.message})`);
    }
  }
  record(
    'docs.integrity',
    failures.length === 0,
    failures.length === 0
      ? `checked=${targets.length} file(s)${degraded ? ' (degraded)' : ''}`
      : `${failures.join('; ')}. Restore the document from git; do not regenerate it.`,
  );
} catch (e) {
  record('docs.integrity', false, e.message);
}

try {
  if (!existsSync(sessionLogPath)) {
    record('session-log.not-empty', false, `session-log missing: ${sessionLogPath}`);
  } else {
    const content = readFileSync(sessionLogPath, 'utf8');
    const entriesIndex = content.search(/^## Entries\s*$/m);

    if (entriesIndex === -1) {
      record('session-log.not-empty', false, 'missing "## Entries" section');
    } else {
      const entriesContent = content.slice(entriesIndex);
      const bulletCount = (entriesContent.match(/^- /gm) ?? []).length;
      sessionLogLastDate = [...entriesContent.matchAll(/^- (\d{4}-\d{2}-\d{2})/gm)].map((m) => m[1]).sort().at(-1) ?? null;
      record('session-log.not-empty', bulletCount > 0, bulletCount > 0 ? `${bulletCount} entries` : 'no bullet entries under ## Entries');
    }
  }
} catch (e) {
  record('session-log.not-empty', false, e.message);
}

try {
  if (!statusOk) {
    record('context.budget', false, 'sprint-status.json unavailable for context budget check');
  } else {
    const budget = status?.handoff?.orchestratorContextBudget;
    const valid = budget === 'low' || budget === 'medium' || budget === 'high';

    if (!valid) {
      record('context.budget', false, `invalid orchestratorContextBudget: ${String(budget)}`);
    } else if (budget === 'high') {
      record('context.budget', true, 'warning: orchestratorContextBudget=high');
    } else {
      record('context.budget', true, `orchestratorContextBudget=${budget}`);
    }
  }
} catch (e) {
  record('context.budget', false, e.message);
}

const anyFail = results.some((r) => !r.ok);

if (PRECOMPACT_HOOK_MODE) {
  // A stale or oversized narrative only warns before compaction: blocking a full context
  // helps nobody, and a session that cannot compact has no room left to trim the handoff.
  // Missing or broken state still blocks, as before.
  const warnsOnly = (entry) => entry.id === 'handoff.fresh'
    || (entry.id === 'handoff.budget' && handoffOverBudget !== null);
  const blocking = results.filter((entry) => !entry.ok && !warnsOnly(entry));
  if (blocking.length > 0) {
    for (const r of blocking) {
      process.stderr.write(`[FAIL] ${r.id} - ${r.detail}\n`);
    }
    process.stderr.write('Checkpoint blocked - update .vibe/agent/handoff.md + session-log.md then retry.\n');
    process.exit(2);
  }
  if (anyFail) {
    const notes = [];
    if (results.some((entry) => entry.id === 'handoff.fresh' && !entry.ok)) {
      notes.push(`handoff narrative last updated ${describeAge(handoffFreshest)}; `
        + `session-log last entry ${sessionLogLastDate ?? 'n/a'}. Compaction continues - refresh the current-state `
        + 'section of .vibe/agent/handoff.md at the next boundary.');
    }
    if (handoffOverBudget !== null) {
      notes.push(`.vibe/agent/handoff.md is over its size budget (${handoffOverBudget}). Compaction continues - `
        + 'move superseded sections to an archive file at the next boundary.');
    }
    process.stdout.write(`${JSON.stringify({ systemMessage: `[vibe-checkpoint] ${notes.join(' ')}` })}\n`);
  }
  process.exit(0);
}

if (JSON_MODE) {
  process.stdout.write(`${JSON.stringify(results, null, 2)}\n`);
} else {
  for (const r of results) {
    const mark = r.ok ? 'OK ' : 'FAIL';
    process.stdout.write(`[${mark}] ${r.id} - ${r.detail}\n`);
  }
}

if (anyFail) {
  process.stderr.write('Checkpoint blocked - update .vibe/agent/handoff.md + session-log.md then retry.\n');
}
process.exit(anyFail ? 1 : 0);
