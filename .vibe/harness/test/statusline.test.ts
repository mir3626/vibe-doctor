import assert from 'node:assert/strict';
import { execFile as execFileCallback, execFileSync, spawn, spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { promisify } from 'node:util';
import { pathToFileURL } from 'node:url';

const execFile = promisify(execFileCallback);
const tempDirs: string[] = [];
const nodeScriptPath = path.resolve('.claude', 'statusline.mjs');
const bashScriptPath = path.resolve('.claude', 'statusline.sh');
const powershellScriptPath = path.resolve('.claude', 'statusline.ps1');
const settingsPath = path.resolve('.claude', 'settings.json');
const emojiTarget = '\u{1F3AF}';
const emojiWarning = '\u26A0\uFE0F';
const emojiSprint = '\u{1F3C3}';
// The risk count depends on the harness profile; keep the session's own model claim out of the fixtures.
const statuslineEnv: NodeJS.ProcessEnv = Object.fromEntries(
  Object.entries(process.env).filter(([key]) => !['VIBE_ACTIVE_MODEL', 'VIBE_ACTIVE_PROVIDER', 'VIBE_HARNESS_PROFILE'].includes(key)),
);

function detectWorkingBash(): string | null {
  try {
    execFileSync('bash', ['--version'], { stdio: 'ignore' });
    if (process.platform === 'win32') {
      const uname = execFileSync('bash', ['-lc', 'uname -s'], { encoding: 'utf8' }).trim();
      if (!/^(MINGW|MSYS|CYGWIN)/.test(uname)) {
        return null;
      }
    }
    return 'bash';
  } catch {
    return null;
  }
}

const bashCommand = detectWorkingBash();

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      await rm(dir, { recursive: true, force: true });
    }
  }
});

async function makeTempDir(prefix: string): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

async function writeJson(root: string, relativePath: string, value: unknown): Promise<void> {
  const filePath = path.join(root, relativePath);
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

async function writeText(root: string, relativePath: string, value: string): Promise<void> {
  const filePath = path.join(root, relativePath);
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, value, 'utf8');
}

async function writeStatus(root: string): Promise<void> {
  await writeJson(root, path.join('.vibe', 'agent', 'sprint-status.json'), {
    handoff: {
      currentSprintId: 'sprint-M9-statusline-permissions',
    },
    sprintsSinceLastAudit: 8,
    sprints: [
      { id: 'sprint-a', status: 'passed' },
      { id: 'sprint-b', status: 'failed' },
      { id: 'sprint-c', status: 'passed' },
    ],
    pendingRisks: [
      { id: 'risk-a', status: 'open' },
      { id: 'risk-b', status: 'resolved' },
      { id: 'risk-c', status: 'open' },
    ],
  });
}

async function runBashStatusline(root: string) {
  return execFile(bashCommand ?? 'bash', [bashScriptPath], {
    cwd: root,
    env: statuslineEnv,
  });
}

function runNodeStatusline(root: string, input?: string, envOverride: NodeJS.ProcessEnv = {}) {
  const result = spawnSync(process.execPath, [nodeScriptPath], {
    cwd: root,
    env: { ...statuslineEnv, ...envOverride },
    input,
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
  return result;
}

function runBashStatuslineBytes(root: string, input?: string, envOverride: NodeJS.ProcessEnv = {}): Buffer {
  const result = spawnSync(bashCommand ?? 'bash', [bashScriptPath], {
    cwd: root,
    env: { ...statuslineEnv, ...envOverride },
    input,
  });

  assert.equal(result.status, 0, result.stderr.toString('utf8'));
  assert.ok(Buffer.isBuffer(result.stdout));
  return result.stdout;
}

async function runPowerShellStatusline(root: string) {
  return execFile('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', powershellScriptPath], {
    cwd: root,
    env: statuslineEnv,
  });
}

describe('statusline wiring', () => {
  it('uses a cross-platform node command in Claude settings', async () => {
    const settings = JSON.parse(await import('node:fs/promises').then(({ readFile }) => readFile(settingsPath, 'utf8'))) as {
      statusLine?: { command?: string };
      hooks?: {
        SessionStart?: Array<{ hooks?: Array<{ command?: string }> }>;
        Notification?: Array<{ matcher?: string; hooks?: Array<{ command?: string }> }>;
        PostToolUse?: Array<{ matcher?: string; hooks?: Array<{ command?: string; if?: string }> }>;
        Stop?: Array<{ hooks?: Array<{ command?: string }> }>;
        PreCompact?: Array<{ hooks?: Array<{ command?: string }> }>;
      };
    };

    assert.equal(settings.statusLine?.command, 'node .claude/statusline.mjs');
    assert.doesNotMatch(settings.statusLine?.command ?? '', /(^|\s)\w+=\S+\s/);
    assert.doesNotMatch(settings.statusLine?.command ?? '', /\/dev\/null|\|\| true/);
    assert.equal(
      settings.hooks?.SessionStart?.[0]?.hooks?.[0]?.command,
      'node "${CLAUDE_PROJECT_DIR}/.vibe/harness/scripts/vibe-agent-session-start.mjs" --hook',
    );
    assert.doesNotMatch(settings.hooks?.SessionStart?.[0]?.hooks?.[0]?.command ?? '', /\/dev\/null|\|\| true/);
    assert.deepEqual(
      settings.hooks?.Notification?.map((entry) => entry.matcher).sort(),
      ['elicitation_dialog', 'idle_prompt', 'permission_prompt'],
    );
    for (const entry of settings.hooks?.Notification ?? []) {
      assert.equal(entry.hooks?.[0]?.command, 'node "${CLAUDE_PROJECT_DIR}/.vibe/harness/scripts/vibe-attention-notify.mjs" --hook');
      assert.doesNotMatch(entry.hooks?.[0]?.command ?? '', /\/dev\/null|\|\| true/);
    }
    // Edit/Write cannot change the tracked file list, so the audit runs
    // only after the Bash calls that can (git add / git commit), not after every edit.
    assert.equal(settings.hooks?.PostToolUse?.length, 1);
    assert.equal(settings.hooks?.PostToolUse?.[0]?.matcher, 'Bash');
    assert.deepEqual(settings.hooks?.PostToolUse?.[0]?.hooks?.map((hook) => hook.if), ['Bash(git add *)', 'Bash(git commit *)']);
    for (const hook of settings.hooks?.PostToolUse?.[0]?.hooks ?? []) {
      assert.equal(hook.command, 'npm --prefix "${CLAUDE_PROJECT_DIR}" run --silent vibe:config-audit -- --hook');
    }
    assert.equal(settings.hooks?.Stop?.[0]?.hooks?.[0]?.command, 'node "${CLAUDE_PROJECT_DIR}/.vibe/harness/scripts/vibe-stop-qa-gate.mjs" --hook');
    assert.equal(settings.hooks?.PreCompact?.[0]?.hooks?.[0]?.command, 'node "${CLAUDE_PROJECT_DIR}/.vibe/harness/scripts/vibe-checkpoint.mjs" --auto-refresh --precompact-hook');
  });
});

describe('statusline.mjs', () => {
  it('renders without requiring bash or PowerShell syntax', async () => {
    const root = await makeTempDir('statusline-node-');
    await writeStatus(root);

    const { stdout, stderr } = runNodeStatusline(root);

    assert.equal(stderr, '');
    assert.equal(stdout, '🎯 sprint-M9-statusline-permissions (2/3) | ⚠️ 2');
  });

  it('hides copied template sprint state before vibe-init', async () => {
    const root = await makeTempDir('statusline-template-state-');
    await writeJson(root, path.join('.vibe', 'agent', 'sprint-status.json'), {
      project: {
        name: 'vibe-doctor',
      },
      handoff: {
        currentSprintId: 'idle',
      },
      sprints: [
        { id: 'sprint-template-a', status: 'passed' },
        { id: 'sprint-template-b', status: 'passed' },
      ],
      pendingRisks: [{ id: 'risk-template-a', status: 'open' }],
    });

    const { stdout, stderr } = runNodeStatusline(root);

    assert.equal(stderr, '');
    assert.equal(stdout, `${emojiTarget} idle (0/0) | ${emojiWarning} 0`);
  });

  it('counts only open audit findings under Astra, where legacy advisories are never resolved', async () => {
    const root = await makeTempDir('statusline-astra-risks-');
    await writeJson(root, path.join('.vibe', 'model-registry.json'), {
      schemaVersion: 1,
      providers: { anthropic: { knownModels: { opus: { apiId: 'claude-opus-5-5', harnessProfile: 'astra' } } } },
    });
    await writeJson(root, path.join('.vibe', 'agent', 'sprint-status.json'), {
      handoff: { currentSprintId: 'idle' },
      sprints: [],
      pendingRisks: [
        { id: 'lightweight-audit-sprint-M1', raisedBy: 'vibe-audit-lightweight', targetSprint: '*', status: 'open', level: 'INFO', text: 'app LOC 4321 > 2000' },
        { id: 'audit-after-sprint-M2', raisedBy: 'vibe-sprint-complete', targetSprint: '*', status: 'open', createdAt: '2026-09-22T00:00:00.000Z', text: 'Evaluator audit due (sprintsSinceLastAudit=5, everyN=5).' },
        { id: 'audit-finding-a', raisedBy: 'evaluator', targetSprint: '*', status: 'open', text: 'real finding' },
        { id: 'audit-finding-b', raisedBy: 'evaluator', targetSprint: '*', status: 'resolved', text: 'closed finding' },
      ],
    });
    const input = `${JSON.stringify({ model: { id: 'claude-opus-5-5[1m]' } })}\n`;

    assert.equal(runNodeStatusline(root, input).stdout, `${emojiTarget} idle (0/0) | ${emojiWarning} 1`);
    assert.equal(runNodeStatusline(root, input, { VIBE_HARNESS_PROFILE: 'legacy' }).stdout, `${emojiTarget} idle (0/0) | ${emojiWarning} 3`);
    assert.equal(
      runNodeStatusline(root, `${JSON.stringify({ model: { id: 'claude-sonnet-5-5' } })}\n`).stdout,
      `${emojiTarget} idle (0/0) | ${emojiWarning} 3`,
    );
    assert.equal(
      runNodeStatusline(root, undefined, { VIBE_ACTIVE_PROVIDER: 'anthropic', VIBE_ACTIVE_MODEL: 'claude-opus-5-5' }).stdout,
      `${emojiTarget} idle (0/0) | ${emojiWarning} 1`,
    );
  });

  it('flags a VIBE_ACTIVE_MODEL whose harness profile differs from the model Claude Code reports', async () => {
    const root = await makeTempDir('statusline-model-env-');
    await writeStatus(root);
    await writeJson(root, path.join('.vibe', 'model-registry.json'), {
      schemaVersion: 1,
      providers: { anthropic: { knownModels: {
        opus: { apiId: 'claude-opus-5-5', harnessProfile: 'astra' },
        fable: { apiId: 'claude-fable-5-2', harnessProfile: 'astra' },
      } } },
    });
    const env = { VIBE_ACTIVE_PROVIDER: 'anthropic', VIBE_ACTIVE_MODEL: 'claude-opus-5-5[1m]' };
    const reported = (id: string) => `${JSON.stringify({ model: { id } })}\n`;
    // The risk count follows the reported model's profile: the two fixture risks are not audit findings.
    const line = (risks: number) => `🎯 sprint-M9-statusline-permissions (2/3) | ${emojiWarning} ${risks}`;

    // Harness commands would keep the Astra profile while the session runs a legacy-profile model.
    assert.equal(
      runNodeStatusline(root, reported('claude-sonnet-5-5'), env).stdout,
      `${line(2)} | ${emojiWarning} VIBE_ACTIVE_MODEL claude-opus-5-5[1m] ≠ claude-sonnet-5-5`,
    );
    // Another model of the same profile changes nothing for harness commands.
    assert.equal(runNodeStatusline(root, reported('claude-fable-5-2'), env).stdout, line(0));
    // A later Opus is on the same profile without a registry entry.
    assert.equal(runNodeStatusline(root, reported('claude-opus-5-6'), env).stdout, line(0));
    // A context-window suffix names the same model; no input or no claim means nothing to compare.
    assert.equal(runNodeStatusline(root, reported('claude-opus-5-5'), env).stdout, line(0));
    assert.equal(runNodeStatusline(root, undefined, env).stdout, line(0));
    assert.equal(runNodeStatusline(root, reported('claude-sonnet-5-5')).stdout, line(2));
  });

  it('reads Claude usage from redirected stdin by default', async () => {
    const root = await makeTempDir('statusline-node-stdin-');
    await writeStatus(root);
    await writeText(
      root,
      'transcript.jsonl',
      JSON.stringify({ message: { usage: { input_tokens: 1500, output_tokens: 500 } } }),
    );

    const transcriptPath = path.join(root, 'transcript.jsonl');
    const { stdout } = runNodeStatusline(root, `${JSON.stringify({ transcript_path: transcriptPath })}\n`);

    assert.equal(stdout, '🎯 sprint-M9-statusline-permissions (2/3) | 💭 Claude 2K | ⚠️ 2');
  });

  it('reads pipe input delivered after the consumer starts waiting', { timeout: 10_000 }, async (t) => {
    const root = await makeTempDir('statusline-delayed-stdin-');
    await writeStatus(root);
    await writeText(root, 'transcript.jsonl', JSON.stringify({ message: { usage: { input_tokens: 1500, output_tokens: 500 } } }));
    await writeText(root, 'stdin-ready.mjs', "process.stdin.once('resume', () => process.stdout.write('STDIN_READY\\n'));\n");
    const child = spawn(process.execPath, ['--import', pathToFileURL(path.join(root, 'stdin-ready.mjs')).href, nodeScriptPath], {
      cwd: root, env: statuslineEnv, stdio: ['pipe', 'pipe', 'pipe'],
    });
    t.after(() => child.kill());
    let stdout = '', stderr = '';
    let timer: ReturnType<typeof setTimeout> | undefined;
    child.stdin.on('error', () => {});
    child.stdout.on('data', (chunk) => {
      stdout += String(chunk);
      if (!timer && stdout.includes('STDIN_READY')) {
        timer = setTimeout(() => child.stdin.end(JSON.stringify({ transcript_path: path.join(root, 'transcript.jsonl') }) + '\n'), 100);
      }
    });
    child.stderr.on('data', (chunk) => { stderr += String(chunk); });
    const code = await new Promise<number | null>((resolve, reject) => {
      child.once('error', reject);
      child.once('close', resolve);
    });
    clearTimeout(timer);
    assert.equal(code, 0, stderr);
    assert.match(stdout, /STDIN_READY/);
    assert.match(stdout, /Claude 2K/);
  });

  it('does not show update nags for exact upstream pins', async () => {
    const root = await makeTempDir('statusline-node-exact-pin-');
    await writeStatus(root);
    await writeJson(root, path.join('.vibe', 'config.json'), {
      harnessVersionInstalled: '1.3.1',
      upstream: { type: 'git', url: 'https://github.com/mir3626/vibe-doctor.git', ref: 'v1.3.1' },
    });
    await writeJson(root, path.join('.vibe', 'sync-cache.json'), {
      latestVersion: '1.4.0',
    });

    const { stdout } = runNodeStatusline(root);

    assert.match(stdout, /v1\.3\.1 pinned$/);
    assert.doesNotMatch(stdout, /\/vibe-sync/);
  });

  it('shows active extended sprint-mode from settings.local.json', async () => {
    const root = await makeTempDir('statusline-sprint-mode-');
    await writeStatus(root);
    await writeJson(root, path.join('.vibe', 'settings-presets', 'agent-delegation.json'), {
      rules: ['Bash(npm run *)'],
    });
    await writeJson(root, path.join('.vibe', 'settings-presets', 'agent-delegation-extended.json'), {
      rules: ['Bash(npm *)', 'Bash(git *)'],
    });
    await writeJson(root, path.join('.claude', 'settings.local.json'), {
      permissions: {
        allow: ['Bash(npm *)', 'Bash(git *)'],
      },
    });

    const { stdout } = runNodeStatusline(root);

    assert.equal(stdout, `🎯 sprint-M9-statusline-permissions (2/3) | ${emojiSprint} sprint:extended | ⚠️ 2`);
  });

  it('renders sprint info and risks when tokens.json is missing', async () => {
    const root = await makeTempDir('statusline-no-tokens-');
    await writeStatus(root);

    const { stdout } = runNodeStatusline(root);

    assert.equal(stdout, '🎯 sprint-M9-statusline-permissions (2/3) | ⚠️ 2');
    assert.doesNotMatch(stdout, /🔧|⏱️/u);
    assert.doesNotMatch(stdout, /💭/u);
  });

  it('renders zero tokens as 0K tok', async () => {
    const root = await makeTempDir('statusline-zero-tokens-');
    await writeStatus(root);
    await writeJson(root, path.join('.vibe', 'agent', 'tokens.json'), {
      updatedAt: '2026-04-16T00:00:00.000Z',
      cumulativeTokens: 0,
      elapsedSeconds: 0,
      sprintTokens: {},
    });

    const { stdout } = runNodeStatusline(root);

    assert.match(stdout, /\| 🔧 Codex 0K \|/u);
  });

  it('shows version suffix when config has harnessVersionInstalled', async () => {
    const root = await makeTempDir('statusline-version-');
    await writeStatus(root);
    await writeJson(root, path.join('.vibe', 'config.json'), {
      harnessVersionInstalled: '1.3.1',
    });

    const { stdout } = runNodeStatusline(root);

    assert.equal(stdout, '🎯 sprint-M9-statusline-permissions (2/3) | ⚠️ 2 | 🏷️ v1.3.1');
  });

  it('shows update hint when latestVersion > installed', async () => {
    const root = await makeTempDir('statusline-update-');
    await writeStatus(root);
    await writeJson(root, path.join('.vibe', 'config.json'), {
      harnessVersionInstalled: '1.3.1',
    });
    await writeJson(root, path.join('.vibe', 'sync-cache.json'), {
      latestVersion: '1.4.0',
    });

    const { stdout } = runNodeStatusline(root);

    assert.equal(stdout, '🎯 sprint-M9-statusline-permissions (2/3) | ⚠️ 2 | 🏷️ v1.3.1 \u26A0 v1.4.0 (/vibe-sync)');
  });

  it('omits suffix when config missing', async () => {
    const root = await makeTempDir('statusline-missing-config-');
    await writeStatus(root);
    await writeJson(root, path.join('.vibe', 'sync-cache.json'), {
      latestVersion: '1.4.0',
    });

    const { stdout } = runNodeStatusline(root);

    assert.equal(stdout, '🎯 sprint-M9-statusline-permissions (2/3) | ⚠️ 2');
  });

  it('omits suffix when config unparseable', async () => {
    const root = await makeTempDir('statusline-bad-config-');
    await writeStatus(root);
    await writeText(root, path.join('.vibe', 'config.json'), '{');
    await writeJson(root, path.join('.vibe', 'sync-cache.json'), {
      latestVersion: '1.4.0',
    });

    const { stdout } = runNodeStatusline(root);

    assert.equal(stdout, '🎯 sprint-M9-statusline-permissions (2/3) | ⚠️ 2');
  });
});

// statusline.sh only starts statusline.mjs, so these cover what the wrapper adds: it runs the
// script, passes stdin and bytes through, and exits 0. Rendering cases run on statusline.mjs.
describe('statusline.sh', { skip: bashCommand === null }, () => {
  it('renders the normal output when sprint and token state files are present', async () => {
    const root = await makeTempDir('statusline-normal-');
    await writeStatus(root);
    await writeJson(root, path.join('.vibe', 'agent', 'tokens.json'), {
      updatedAt: '2026-04-16T00:00:00.000Z',
      cumulativeTokens: 12_345,
      elapsedSeconds: 120,
      sprintTokens: {
        'sprint-M9-statusline-permissions': 12_345,
      },
    });

    const { stdout } = await runBashStatusline(root);

    assert.match(stdout, /^🎯 .+ \(\d+\/\d+\) \| ⏱️ \d+m \| 🔧 Codex \d+K \| ⚠️ \d+$/u);
  });

  it('prints nothing and exits successfully when sprint-status.json is missing', async () => {
    const root = await makeTempDir('statusline-no-status-');

    const { stdout, stderr } = await runBashStatusline(root);

    assert.equal(stdout, '');
    assert.equal(stderr, '');
  });

  it('bash statusline sums Claude usage from stdin transcript_path', async () => {
    const root = await makeTempDir('statusline-claude-usage-');
    await writeStatus(root);
    await writeJson(root, path.join('.vibe', 'agent', 'tokens.json'), {
      updatedAt: '2026-04-16T00:00:00.000Z',
      cumulativeTokens: 4_999,
      elapsedSeconds: 180,
      sprintTokens: {},
    });
    await writeText(
      root,
      'transcript.jsonl',
      [
        JSON.stringify({ message: { usage: { input_tokens: 1200, output_tokens: 800 } } }),
        JSON.stringify({ usage: { input_tokens: 2500, output_tokens: 600 } }),
        JSON.stringify({ message: { usage: { input_tokens: 100, output_tokens: 0, cache_read_input_tokens: 900 } } }),
      ].join('\n'),
    );

    const transcriptPath = path.join(root, 'transcript.jsonl');
    const stdout = runBashStatuslineBytes(
      root,
      `${JSON.stringify({ transcript_path: transcriptPath })}\n`,
      { VIBE_STATUSLINE_READ_STDIN: '1' },
    ).toString('utf8');

    assert.equal(stdout, '🎯 sprint-M9-statusline-permissions (2/3) | ⏱️ 3m | 💭 Claude 5K | 🔧 Codex 4K | ⚠️ 2');
  });

  it('bash statusline emits expected emoji bytes', async () => {
    const root = await makeTempDir('statusline-emoji-bytes-');
    await writeStatus(root);
    const stdout = runBashStatuslineBytes(root);

    assert.ok(stdout.includes(Buffer.from('🎯', 'utf8')));
    assert.ok(stdout.includes(Buffer.from('⚠️', 'utf8')));
    assert.equal(stdout.toString('utf8'), '🎯 sprint-M9-statusline-permissions (2/3) | ⚠️ 2');
  });
});

describe('statusline.ps1', { skip: process.platform !== 'win32' }, () => {
  it('matches the same one-line contract on Windows', async () => {
    const root = await makeTempDir('statusline-ps1-');
    await writeStatus(root);
    await writeJson(root, path.join('.vibe', 'agent', 'tokens.json'), {
      updatedAt: '2026-04-16T00:00:00.000Z',
      cumulativeTokens: 2_000,
      elapsedSeconds: 61,
      sprintTokens: {
        'sprint-M9-statusline-permissions': 2_000,
      },
    });

    const { stdout } = await runPowerShellStatusline(root);

    assert.equal(stdout, '🎯 sprint-M9-statusline-permissions (2/3) | ⏱️ 1m | 🔧 Codex 2K | ⚠️ 2');
  });
});
