import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import {
  lstat,
  mkdir,
  readFile,
  readdir,
  readlink,
  rm,
  writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { finished } from 'node:stream/promises';
import { run } from 'node:test';
import { spec } from 'node:test/reporters';
import { getBooleanFlag, getStringFlag, parseArgs } from '../lib/args.js';
import { runMain } from '../lib/cli.js';
import { runtimeHarnessProfile } from '../lib/harness-profile.mjs';

const MANIFEST_PATH = '.vibe/harness/test/groups.json';
const RECEIPT_SCHEMA_VERSION = 'vibe-verification-receipt-v1';
const RECEIPT_ROOT = '.vibe/runs/verification-receipts';
const TEST_ROOT = '.vibe/harness/test';
const TEST_SUFFIX = '.test.ts';

type VerificationTier = 'fast' | 'workflow' | 'release';
type VerificationRunner = 'command' | 'node-test';

export interface VerificationGroup {
  id: string;
  description: string;
  tier: VerificationTier;
  runner: VerificationRunner;
  command?: string[];
  testFiles?: string[];
  inputPatterns: string[];
  impactPatterns: string[];
  // A group with an audited dependency list can opt out of broad shared globs.
  // Global invalidators and unknown harness paths still select every group.
  inheritSharedPatterns?: boolean;
}

export interface VerificationManifest {
  schemaVersion: 'vibe-test-groups-v1';
  globalInputPatterns: string[];
  globalInvalidatorPatterns: string[];
  sharedInputPatterns: string[];
  sharedImpactPatterns: string[];
  environmentKeys: string[];
  groups: VerificationGroup[];
}

export interface VerificationReceipt {
  schemaVersion: typeof RECEIPT_SCHEMA_VERSION;
  groupId: string;
  inputHash: string;
  tier: VerificationTier;
  runner: VerificationRunner;
  passedAt: string;
  durationMs: number;
  observedHead: string | null;
  baseSha: string | null;
  changedPaths: string[];
}

export interface GroupSelection {
  selectedGroupIds: string[];
  ignoredPaths: string[];
  unknownHarnessPaths: string[];
  forceSelectedGroups: boolean;
  reasons: Record<string, string[]>;
}

export interface VerificationPlanGroup {
  id: string;
  tier: VerificationTier;
  runner: VerificationRunner;
  inputHash: string;
  action: 'run' | 'reuse';
  reasons: string[];
  receiptPath: string;
}

export interface VerificationPlan {
  schemaVersion: 'vibe-verification-plan-v1';
  mode: 'all' | 'changed' | 'group' | 'tier';
  baseSha: string | null;
  observedHead: string | null;
  changedPaths: string[];
  ignoredPaths: string[];
  unknownHarnessPaths: string[];
  groups: VerificationPlanGroup[];
}

interface SyncOwnership {
  harnessPatterns: string[];
  hybridPaths: Set<string>;
}

interface CliOptions {
  root: string;
  all: boolean;
  force: boolean;
  planOnly: boolean;
  json: boolean;
  testsOnly: boolean;
  baseSha?: string;
  explicitPaths?: string[];
  groupIds?: string[];
  tier?: VerificationTier;
}

interface ChangedPathResult {
  paths: string[];
  forceAllReason?: string;
}

function normalizePath(value: string): string {
  return value.replaceAll('\\', '/').replace(/^\.\/+/, '');
}

function isSafeRelativePath(value: string): boolean {
  const normalized = normalizePath(value);
  return (
    normalized.length > 0
    && !path.posix.isAbsolute(normalized)
    && normalized !== '..'
    && !normalized.startsWith('../')
    && !normalized.includes('/../')
  );
}

function segmentMatches(pattern: string, candidate: string): boolean {
  let expression = '^';
  for (const character of pattern) {
    if (character === '*') {
      expression += '[^/]*';
    } else if (character === '?') {
      expression += '[^/]';
    } else {
      expression += character.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
  }
  expression += '$';
  return new RegExp(expression).test(candidate);
}

function matchSegments(
  patternSegments: string[],
  candidateSegments: string[],
  patternIndex = 0,
  candidateIndex = 0,
): boolean {
  const patternSegment = patternSegments[patternIndex];
  if (patternSegment === '**') {
    if (patternIndex === patternSegments.length - 1) {
      return true;
    }
    for (let index = candidateIndex; index <= candidateSegments.length; index += 1) {
      if (matchSegments(patternSegments, candidateSegments, patternIndex + 1, index)) {
        return true;
      }
    }
    return false;
  }
  if (patternSegment === undefined) {
    return candidateIndex === candidateSegments.length;
  }
  const candidateSegment = candidateSegments[candidateIndex];
  if (candidateSegment === undefined || !segmentMatches(patternSegment, candidateSegment)) {
    return false;
  }
  return matchSegments(patternSegments, candidateSegments, patternIndex + 1, candidateIndex + 1);
}

export function matchesPathPattern(pattern: string, candidate: string): boolean {
  return matchSegments(
    normalizePath(pattern).split('/'),
    normalizePath(candidate).split('/'),
  );
}

function matchesAny(patterns: string[], candidate: string): boolean {
  return patterns.some((pattern) => matchesPathPattern(pattern, candidate));
}

function assertStringArray(value: unknown, label: string): asserts value is string[] {
  if (!Array.isArray(value) || value.some((entry) => typeof entry !== 'string')) {
    throw new Error(`${label} must be a string array`);
  }
  for (const entry of value) {
    if (!isSafeRelativePath(entry)) {
      throw new Error(`${label} contains an unsafe path: ${entry}`);
    }
  }
}

export function validateVerificationManifest(
  value: unknown,
  rootTestFiles: string[],
): VerificationManifest {
  if (!value || typeof value !== 'object') {
    throw new Error('verification manifest must be an object');
  }
  const manifest = value as Partial<VerificationManifest>;
  if (manifest.schemaVersion !== 'vibe-test-groups-v1') {
    throw new Error(`unsupported verification manifest schema: ${String(manifest.schemaVersion)}`);
  }
  assertStringArray(manifest.globalInputPatterns, 'globalInputPatterns');
  assertStringArray(manifest.globalInvalidatorPatterns, 'globalInvalidatorPatterns');
  assertStringArray(manifest.sharedInputPatterns, 'sharedInputPatterns');
  assertStringArray(manifest.sharedImpactPatterns, 'sharedImpactPatterns');
  assertStringArray(manifest.environmentKeys, 'environmentKeys');
  if (!Array.isArray(manifest.groups) || manifest.groups.length === 0) {
    throw new Error('verification manifest groups must be a non-empty array');
  }

  const ids = new Set<string>();
  const testOwners = new Map<string, string>();
  for (const group of manifest.groups) {
    if (!group || typeof group !== 'object') {
      throw new Error('verification group must be an object');
    }
    if (!/^[a-z0-9][a-z0-9-]*$/.test(group.id)) {
      throw new Error(`invalid verification group id: ${String(group.id)}`);
    }
    if (ids.has(group.id)) {
      throw new Error(`duplicate verification group id: ${group.id}`);
    }
    ids.add(group.id);
    if (!['fast', 'workflow', 'release'].includes(group.tier)) {
      throw new Error(`invalid tier for group ${group.id}: ${String(group.tier)}`);
    }
    if (!['command', 'node-test'].includes(group.runner)) {
      throw new Error(`invalid runner for group ${group.id}: ${String(group.runner)}`);
    }
    assertStringArray(group.inputPatterns, `${group.id}.inputPatterns`);
    assertStringArray(group.impactPatterns, `${group.id}.impactPatterns`);
    if (group.inheritSharedPatterns !== undefined && typeof group.inheritSharedPatterns !== 'boolean') {
      throw new Error(`${group.id}.inheritSharedPatterns must be a boolean`);
    }
    if (group.runner === 'command') {
      if (!Array.isArray(group.command) || group.command.length === 0) {
        throw new Error(`command group ${group.id} must declare command`);
      }
      if (group.command.some((entry) => typeof entry !== 'string')) {
        throw new Error(`command group ${group.id} command must contain strings`);
      }
      if (group.testFiles !== undefined && group.testFiles.length > 0) {
        throw new Error(`command group ${group.id} cannot own testFiles`);
      }
      continue;
    }

    assertStringArray(group.testFiles, `${group.id}.testFiles`);
    if (group.testFiles.length === 0) {
      throw new Error(`node-test group ${group.id} must own at least one test file`);
    }
    for (const filePath of group.testFiles) {
      if (!filePath.startsWith(`${TEST_ROOT}/`) || !filePath.endsWith(TEST_SUFFIX)) {
        throw new Error(`invalid root harness test path in ${group.id}: ${filePath}`);
      }
      const prior = testOwners.get(filePath);
      if (prior) {
        throw new Error(`test file ${filePath} is owned by both ${prior} and ${group.id}`);
      }
      testOwners.set(filePath, group.id);
    }
  }

  const expected = new Set(rootTestFiles.map(normalizePath));
  const actual = new Set(testOwners.keys());
  const missing = [...expected].filter((entry) => !actual.has(entry));
  const stale = [...actual].filter((entry) => !expected.has(entry));
  if (missing.length > 0 || stale.length > 0) {
    throw new Error([
      missing.length > 0 ? `unowned root harness tests: ${missing.join(', ')}` : '',
      stale.length > 0 ? `manifest test paths not found: ${stale.join(', ')}` : '',
    ].filter(Boolean).join('; '));
  }
  return manifest as VerificationManifest;
}

// Paths can span read boundaries, including in the middle of a UTF-8 character.
// Git -z escapes nothing. Publish the list only after the last NUL and a successful exit.
async function gitPaths(root: string, args: string[]): Promise<string[]> {
  const git = spawn('git', args, { cwd: root, windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'] });
  const entries: string[] = [];
  const read = async () => {
    let pending = '';
    for await (const chunk of git.stdout.setEncoding('utf8')) {
      const fields = (pending + chunk).split('\0');
      pending = fields.pop()!;
      for (const field of fields) entries.push(field);
    }
    if (pending) throw new Error(`git ${args[0]} returned an incomplete path`);
  };
  const [[code, signal]] = await Promise.all([once(git, 'close'), read()]);
  if (code !== 0) throw new Error(`git ${args[0]} failed (${signal ?? code})`);
  return entries;
}

function gitText(root: string, args: string[]): string {
  return execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    windowsHide: true,
  }).trim();
}

function parseStatusPaths(tokens: string[]): string[] {
  const result: string[] = [];
  for (let index = 0; index < tokens.length; index += 1) {
    const entry = tokens[index];
    if (!entry) {
      continue;
    }
    const status = entry.slice(0, 2);
    const candidate = normalizePath(entry.slice(3));
    if (candidate) {
      result.push(candidate);
    }
    if (status.includes('R') || status.includes('C')) {
      const paired = normalizePath(tokens[index + 1] ?? '');
      if (!paired) throw new Error('git status returned an incomplete rename or copy');
      result.push(paired);
      index += 1;
    }
  }
  return result;
}

function uniqueSorted(values: string[]): string[] {
  return [...new Set(values.map(normalizePath).filter(Boolean))].sort();
}

export async function listHarnessTestFiles(root: string, relative = TEST_ROOT): Promise<string[]> {
  const entries = await readdir(path.join(root, relative), { withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(TEST_SUFFIX))
    .map((entry) => `${relative}/${entry.name}`);
  for (const entry of entries.filter((item) => item.isDirectory() && !['stagehand', 'fixtures'].includes(item.name))) {
    files.push(...await listHarnessTestFiles(root, `${relative}/${entry.name}`));
  }
  return files.sort();
}

async function loadManifest(root: string): Promise<VerificationManifest> {
  const raw = await readFile(path.join(root, MANIFEST_PATH), 'utf8');
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    throw new Error(
      `failed to parse ${MANIFEST_PATH}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  return validateVerificationManifest(parsed, await listHarnessTestFiles(root));
}

async function listRepositoryFiles(root: string): Promise<string[]> {
  return uniqueSorted(await gitPaths(root, ['ls-files', '-co', '--exclude-standard', '-z']));
}

function resolveObservedHead(root: string): string | null {
  try {
    return gitText(root, ['rev-parse', 'HEAD']);
  } catch {
    return null;
  }
}

async function collectChangedPaths(
  root: string,
  baseSha: string | undefined,
  explicitPaths: string[] | undefined,
): Promise<ChangedPathResult> {
  if (explicitPaths && explicitPaths.length > 0) {
    return { paths: uniqueSorted(explicitPaths) };
  }
  try {
    if (baseSha) {
      const resolved = gitText(root, ['rev-parse', '--verify', `${baseSha}^{commit}`]);
      try {
        execFileSync('git', ['merge-base', '--is-ancestor', resolved, 'HEAD'], {
          cwd: root,
          stdio: 'ignore',
          windowsHide: true,
        });
      } catch {
        return {
          paths: [],
          forceAllReason: `verification base is not an ancestor of HEAD: ${resolved}`,
        };
      }
      const tracked = await gitPaths(root, ['diff', '--name-only', '--no-renames', '-z', resolved, '--']);
      const untracked = await gitPaths(root, ['ls-files', '--others', '--exclude-standard', '-z']);
      return { paths: uniqueSorted([...tracked, ...untracked]) };
    }
    return {
      paths: uniqueSorted(parseStatusPaths(
        await gitPaths(root, ['status', '--porcelain=v1', '-z', '--untracked-files=all']),
      )),
    };
  } catch (error) {
    return {
      paths: [],
      forceAllReason: `unable to determine changed paths: ${
        error instanceof Error ? error.message : String(error)
      }`,
    };
  }
}

async function loadSyncOwnership(root: string): Promise<SyncOwnership> {
  try {
    const raw = await readFile(path.join(root, '.vibe', 'sync-manifest.json'), 'utf8');
    const parsed = JSON.parse(raw) as {
      files?: { harness?: unknown; hybrid?: unknown };
    };
    if (
      !Array.isArray(parsed.files?.harness)
      || parsed.files.harness.some((entry) => typeof entry !== 'string')
      || !parsed.files?.hybrid
      || typeof parsed.files.hybrid !== 'object'
    ) {
      throw new Error('invalid sync ownership');
    }
    return {
      harnessPatterns: parsed.files.harness as string[],
      hybridPaths: new Set(Object.keys(parsed.files.hybrid).map(normalizePath)),
    };
  } catch {
    return {
      harnessPatterns: [
        '.vibe/harness/**',
        '.vibe/settings-presets/**',
        '.claude/agents/**',
        '.claude/skills/**',
        '.claude/templates/**',
        '.codex/agents/**',
        '.codex/skills/**',
        'docs/context/**',
        'docs/guides/**',
        'bridge-runbook.md',
        'scripts/vibe-sync-bootstrap.mjs',
      ],
      hybridPaths: new Set([
        'CLAUDE.md',
        'AGENTS.md',
        'GEMINI.md',
        '.claude/settings.json',
        '.vibe/config.json',
        'package.json',
      ]),
    };
  }
}

function isHarnessOwned(filePath: string, ownership: SyncOwnership): boolean {
  const normalized = normalizePath(filePath);
  return (
    ownership.hybridPaths.has(normalized)
    || matchesAny(ownership.harnessPatterns, normalized)
  );
}

export function selectVerificationGroups(
  manifest: VerificationManifest,
  changedPaths: string[],
  ownership: SyncOwnership,
  options: {
    all?: boolean;
    testsOnly?: boolean;
    groupIds?: string[];
    tier?: VerificationTier;
    forceAllReason?: string;
  } = {},
): GroupSelection {
  const applicable = manifest.groups.filter((group) => !options.testsOnly || group.runner === 'node-test');
  const applicableIds = new Set(applicable.map((group) => group.id));
  const reasons: Record<string, string[]> = Object.fromEntries(
    applicable.map((group) => [group.id, []]),
  );
  let selected = new Set<string>();
  let forceSelectedGroups = false;

  if (options.groupIds && options.groupIds.length > 0) {
    for (const id of options.groupIds) {
      if (!applicableIds.has(id)) {
        throw new Error(`unknown or inapplicable verification group: ${id}`);
      }
      selected.add(id);
      reasons[id]?.push('explicit group selection');
    }
  } else if (options.tier) {
    for (const group of applicable.filter((entry) => entry.tier === options.tier)) {
      selected.add(group.id);
      reasons[group.id]?.push(`explicit tier selection: ${options.tier}`);
    }
  } else if (options.all || options.forceAllReason) {
    selected = new Set(applicableIds);
    forceSelectedGroups = Boolean(options.forceAllReason);
    for (const id of selected) {
      reasons[id]?.push(options.forceAllReason ?? 'all groups requested');
    }
  }

  const ignoredPaths: string[] = [];
  const unknownHarnessPaths: string[] = [];
  if (
    !options.all
    && !options.forceAllReason
    && (!options.groupIds || options.groupIds.length === 0)
    && !options.tier
  ) {
    for (const filePath of uniqueSorted(changedPaths)) {
      if (matchesAny(manifest.globalInvalidatorPatterns, filePath)) {
        selected = new Set(applicableIds);
        for (const id of selected) {
          reasons[id]?.push(`global invalidator: ${filePath}`);
        }
        continue;
      }

      const matchedGroups = applicable.filter((group) => {
        const patterns = [
          ...(group.inheritSharedPatterns === false ? [] : manifest.sharedImpactPatterns),
          ...group.impactPatterns,
          ...(group.testFiles ?? []),
        ];
        return matchesAny(patterns, filePath);
      });
      const runtimeGroups = matchedGroups.filter((group) => group.runner === 'node-test');
      if (matchedGroups.length > 0 && (runtimeGroups.length > 0 || !isHarnessOwned(filePath, ownership))) {
        for (const group of matchedGroups) {
          selected.add(group.id);
          reasons[group.id]?.push(`changed input: ${filePath}`);
        }
        continue;
      }
      if (isHarnessOwned(filePath, ownership)) {
        unknownHarnessPaths.push(filePath);
      } else {
        ignoredPaths.push(filePath);
      }
    }
    if (unknownHarnessPaths.length > 0) {
      selected = new Set(applicableIds);
      for (const id of selected) {
        reasons[id]?.push(`unknown harness impact: ${unknownHarnessPaths.join(', ')}`);
      }
    }
  }

  return {
    selectedGroupIds: applicable
      .filter((group) => selected.has(group.id))
      .map((group) => group.id),
    ignoredPaths: uniqueSorted(ignoredPaths),
    unknownHarnessPaths: uniqueSorted(unknownHarnessPaths),
    forceSelectedGroups,
    reasons,
  };
}

function updateHash(
  hash: ReturnType<typeof createHash>,
  label: string,
  value: Buffer | string | number,
): void {
  const buffer = Buffer.isBuffer(value) ? value : Buffer.from(String(value), 'utf8');
  hash.update(`${label}\0${buffer.length}\0`, 'utf8');
  hash.update(buffer);
  hash.update('\0', 'utf8');
}

function exactPatterns(patterns: string[]): string[] {
  return patterns.filter((pattern) => !pattern.includes('*') && !pattern.includes('?'));
}

async function hashFile(
  hash: ReturnType<typeof createHash>,
  root: string,
  relativePath: string,
): Promise<void> {
  const normalized = normalizePath(relativePath);
  const absolutePath = path.join(root, ...normalized.split('/'));
  updateHash(hash, 'path', normalized);
  try {
    const stat = await lstat(absolutePath);
    updateHash(hash, 'mode', stat.mode);
    if (stat.isSymbolicLink()) {
      updateHash(hash, 'symlink', await readlink(absolutePath));
    } else if (stat.isFile()) {
      updateHash(hash, 'file', await readFile(absolutePath));
    } else {
      updateHash(hash, 'kind', 'non-file');
    }
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') {
      updateHash(hash, 'kind', 'missing');
      return;
    }
    throw error;
  }
}

export async function computeGroupInputHash(
  root: string,
  manifest: VerificationManifest,
  group: VerificationGroup,
  repositoryFiles: string[],
  extraInputPaths: string[] = [],
): Promise<string> {
  const hash = createHash('sha256');
  updateHash(hash, 'receiptSchema', RECEIPT_SCHEMA_VERSION);
  updateHash(hash, 'manifestSchema', manifest.schemaVersion);
  updateHash(hash, 'profile', runtimeHarnessProfile(process.env, root).profile);
  updateHash(hash, 'group', JSON.stringify(group));
  updateHash(hash, 'node', process.version);
  updateHash(hash, 'execPath', process.execPath);
  updateHash(hash, 'platform', `${process.platform}/${process.arch}`);
  for (const key of manifest.environmentKeys) {
    updateHash(hash, `env:${key}`, process.env[key] ?? '<unset>');
  }

  const patterns = [
    ...manifest.globalInputPatterns,
    ...(group.inheritSharedPatterns === false ? [] : manifest.sharedInputPatterns),
    ...group.inputPatterns,
  ];
  const paths = new Set<string>([
    ...exactPatterns(patterns),
    ...(group.testFiles ?? []),
    ...extraInputPaths,
  ].map(normalizePath));
  for (const filePath of repositoryFiles) {
    if (matchesAny(patterns, filePath)) {
      paths.add(filePath);
    }
  }
  for (const filePath of [...paths].sort()) {
    await hashFile(hash, root, filePath);
  }
  return hash.digest('hex');
}

function receiptPath(root: string, groupId: string, inputHash: string): string {
  return path.join(root, RECEIPT_ROOT, groupId, `${inputHash}.json`);
}

export async function readSuccessfulReceipt(
  root: string,
  groupId: string,
  inputHash: string,
): Promise<VerificationReceipt | null> {
  try {
    const raw = await readFile(receiptPath(root, groupId, inputHash), 'utf8');
    const parsed = JSON.parse(raw) as Partial<VerificationReceipt>;
    if (
      parsed.schemaVersion !== RECEIPT_SCHEMA_VERSION
      || parsed.groupId !== groupId
      || parsed.inputHash !== inputHash
    ) {
      return null;
    }
    if (
      !['fast', 'workflow', 'release'].includes(parsed.tier ?? '')
      || !['command', 'node-test'].includes(parsed.runner ?? '')
      || typeof parsed.passedAt !== 'string' || !Number.isFinite(Date.parse(parsed.passedAt))
      || typeof parsed.durationMs !== 'number' || !Number.isFinite(parsed.durationMs) || parsed.durationMs < 0
      || !Array.isArray(parsed.changedPaths) || parsed.changedPaths.some((entry) => typeof entry !== 'string')
      || !(parsed.observedHead === null || typeof parsed.observedHead === 'string')
      || !(parsed.baseSha === null || typeof parsed.baseSha === 'string')
    ) return null;
    return parsed as VerificationReceipt;
  } catch {
    return null;
  }
}

async function writeSuccessfulReceipt(
  root: string,
  receipt: VerificationReceipt,
): Promise<void> {
  const target = receiptPath(root, receipt.groupId, receipt.inputHash);
  await mkdir(path.dirname(target), { recursive: true });
  if (existsSync(target)
    && !(await readSuccessfulReceipt(root, receipt.groupId, receipt.inputHash))) {
    await rm(target, { force: true });
  }
  try {
    await writeFile(target, `${JSON.stringify(receipt, null, 2)}\n`, {
      encoding: 'utf8',
      flag: 'wx',
    });
  } catch (error) {
    if (!error || typeof error !== 'object' || !('code' in error) || error.code !== 'EEXIST') {
      throw error;
    }
  }
}

async function invalidateReceipt(root: string, groupId: string, inputHash: string): Promise<void> {
  await rm(receiptPath(root, groupId, inputHash), { force: true });
}

/**
 * Test files and command groups run as children of this process and inherit its environment.
 */
function adoptVerificationEnvironment(): void {
  process.env.VIBE_HARNESS_HOOKS = 'on';
  process.env.VIBE_SKIP_AGENT_SESSION_START = '1';
  delete process.env.CLAUDE_PROJECT_DIR;
  // The verifier starts a standalone test run, including when invoked by a test.
  // Inheriting this private marker makes Node silently skip nested test files.
  delete process.env.NODE_TEST_CONTEXT;
}

function resolveCommand(root: string, command: string[]): { executable: string; args: string[] } {
  const values = command.map((entry) => entry
    .replaceAll('{node}', process.execPath)
    .replaceAll('{root}', root));
  const executable = values[0];
  if (!executable) {
    throw new Error('verification command has no executable');
  }
  return { executable, args: values.slice(1) };
}

function runCommandGroup(root: string, group: VerificationGroup): number {
  const command = resolveCommand(root, group.command ?? []);
  const result = spawnSync(command.executable, command.args, {
    cwd: root,
    shell: false,
    stdio: 'inherit',
    windowsHide: true,
  });
  if (result.error) {
    throw result.error;
  }
  return result.status ?? 1;
}

function testFileKey(filePath: string): string {
  const resolved = path.resolve(filePath);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

/**
 * Runs the test files of every given group in one runner and returns the ids of the groups
 * that own a failed file. One runner shares its worker processes across the groups, so a
 * group's files no longer wait for the slowest file of the group before it.
 */
async function runNodeTestGroups(root: string, groups: VerificationGroup[]): Promise<Set<string>> {
  const groupIdsByFile = new Map<string, string[]>();
  for (const group of groups) {
    for (const testFile of group.testFiles ?? []) {
      const key = testFileKey(path.join(root, testFile));
      groupIdsByFile.set(key, [...(groupIdsByFile.get(key) ?? []), group.id]);
    }
  }
  const failedGroupIds = new Set<string>();
  if (groupIdsByFile.size === 0) {
    return failedGroupIds;
  }
  // The runner starts each test file as a child of this process with these Node options
  // added to its own (`--import tsx` when this process was started with it).
  const execArgv: string[] = [];
  const preload = path.join(root, '.vibe', 'harness', 'test', 'windows-hide-child-process.cjs');
  if (existsSync(preload)) {
    execArgv.push('--require', preload);
  }
  if (!process.execArgv.some((argument) => /(^|[\\/])tsx([\\/]|$)/u.test(argument))) {
    execArgv.push('--import', 'tsx');
  }
  const events = run({
    files: [...groupIdsByFile.keys()].sort(),
    cwd: root,
    concurrency: true,
    execArgv,
  });
  events.on('test:fail', (event) => {
    if (event.todo !== undefined && event.todo !== false && event.todo !== '') {
      return;
    }
    // A failure that names no known file cannot be attributed, so every group fails.
    const owners = groupIdsByFile.get(testFileKey(event.file ?? '')) ?? groups.map((group) => group.id);
    for (const groupId of owners) {
      failedGroupIds.add(groupId);
    }
  });
  const report = events.compose(spec);
  report.pipe(process.stdout, { end: false });
  await finished(report);
  return failedGroupIds;
}

function parseCsv(value: string | undefined): string[] | undefined {
  if (!value) {
    return undefined;
  }
  const parsed = uniqueSorted(value.split(',').map((entry) => entry.trim()));
  return parsed.length > 0 ? parsed : undefined;
}

function parseTier(value: string | undefined): VerificationTier | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (!['fast', 'workflow', 'release'].includes(value)) {
    throw new Error(`invalid verification tier: ${value}`);
  }
  return value as VerificationTier;
}

async function parseCliOptions(): Promise<CliOptions> {
  const parsed = parseArgs(process.argv.slice(2));
  const root = path.resolve(getStringFlag(parsed, 'root', process.cwd()) ?? process.cwd());
  const forwardedBaseFlags = ['changed', 'plan', 'json', 'tests-only', 'all', 'force'];
  const consumedBaseFlags = forwardedBaseFlags
    .map((name) => ({ name, value: parsed.flags[name] }))
    .filter((entry): entry is { name: string; value: string } =>
      typeof entry.value === 'string' && entry.value !== 'true');
  const positionals = [
    ...parsed.positionals,
    ...consumedBaseFlags.map((entry) => entry.value),
  ];
  if (positionals.length > 1) {
    throw new Error(`unexpected positional arguments: ${positionals.slice(1).join(', ')}`);
  }
  const positionalBase = positionals[0]?.trim();
  const booleanFlag = (name: string): boolean =>
    getBooleanFlag(parsed, name) || consumedBaseFlags.some((entry) => entry.name === name);
  const baseSha = getStringFlag(parsed, 'base')
    ?? positionalBase
    ?? (process.env.VIBE_VERIFY_BASE?.trim() || undefined);
  const explicitPaths = parseCsv(
    getStringFlag(parsed, 'paths') ?? getStringFlag(parsed, 'path'),
  );
  const groupIds = parseCsv(getStringFlag(parsed, 'group'));
  const tier = parseTier(getStringFlag(parsed, 'tier'));
  return {
    root,
    all: booleanFlag('all'),
    force: booleanFlag('force'),
    planOnly: booleanFlag('plan'),
    json: booleanFlag('json'),
    testsOnly: booleanFlag('tests-only'),
    ...(baseSha ? { baseSha } : {}),
    ...(explicitPaths ? { explicitPaths } : {}),
    ...(groupIds ? { groupIds } : {}),
    ...(tier ? { tier } : {}),
  };
}

async function createPlan(options: CliOptions): Promise<{
  plan: VerificationPlan;
  manifest: VerificationManifest;
}> {
  const manifest = await loadManifest(options.root);
  const ownership = await loadSyncOwnership(options.root);
  const changed = await collectChangedPaths(
    options.root,
    options.baseSha,
    options.explicitPaths,
  );
  const selection = selectVerificationGroups(manifest, changed.paths, ownership, {
    all: options.all,
    testsOnly: options.testsOnly,
    ...(options.groupIds ? { groupIds: options.groupIds } : {}),
    ...(options.tier ? { tier: options.tier } : {}),
    ...(changed.forceAllReason ? { forceAllReason: changed.forceAllReason } : {}),
  });
  const repositoryFiles = selection.selectedGroupIds.length ? await listRepositoryFiles(options.root) : [];
  const observedHead = resolveObservedHead(options.root);
  const groups: VerificationPlanGroup[] = [];
  for (const group of manifest.groups.filter((entry) =>
    selection.selectedGroupIds.includes(entry.id))) {
    const inputHash = await computeGroupInputHash(
      options.root,
      manifest,
      group,
      repositoryFiles,
      selection.unknownHarnessPaths,
    );
    const receipt = await readSuccessfulReceipt(options.root, group.id, inputHash);
    const mustRun = options.force || selection.forceSelectedGroups || receipt === null;
    groups.push({
      id: group.id,
      tier: group.tier,
      runner: group.runner,
      inputHash,
      action: mustRun ? 'run' : 'reuse',
      reasons: selection.reasons[group.id] ?? [],
      receiptPath: normalizePath(path.relative(
        options.root,
        receiptPath(options.root, group.id, inputHash),
      )),
    });
  }
  const mode: VerificationPlan['mode'] = options.groupIds
    ? 'group'
    : options.tier
      ? 'tier'
      : options.all
        ? 'all'
        : 'changed';
  return {
    manifest,
    plan: {
      schemaVersion: 'vibe-verification-plan-v1',
      mode,
      baseSha: options.baseSha ?? null,
      observedHead,
      changedPaths: changed.paths,
      ignoredPaths: selection.ignoredPaths,
      unknownHarnessPaths: selection.unknownHarnessPaths,
      groups,
    },
  };
}

function printHumanPlan(plan: VerificationPlan): void {
  const run = plan.groups.filter((group) => group.action === 'run').map((group) => group.id);
  const reuse = plan.groups.filter((group) => group.action === 'reuse').map((group) => group.id);
  console.log(
    `[vibe-verify] mode=${plan.mode} changed=${plan.changedPaths.length} `
    + `run=${run.length} reuse=${reuse.length} ignored=${plan.ignoredPaths.length}`,
  );
  if (run.length > 0) {
    console.log(`[vibe-verify] run: ${run.join(', ')}`);
  }
  if (reuse.length > 0) {
    console.log(`[vibe-verify] reuse: ${reuse.join(', ')}`);
  }
  if (plan.unknownHarnessPaths.length > 0) {
    console.log(`[vibe-verify] fail-closed unknown: ${plan.unknownHarnessPaths.join(', ')}`);
  }
}

async function executePlan(
  root: string,
  manifest: VerificationManifest,
  plan: VerificationPlan,
): Promise<void> {
  adoptVerificationEnvironment();
  const byId = new Map(manifest.groups.map((group) => [group.id, group]));
  const runnable = plan.groups.filter((group) => group.action === 'run');
  const verifyStableInputs = async (planned: VerificationPlanGroup, group: VerificationGroup): Promise<void> => {
    const current = await computeGroupInputHash(root, manifest, group, await listRepositoryFiles(root), plan.unknownHarnessPaths);
    if (current !== planned.inputHash) {
      await invalidateReceipt(root, planned.id, planned.inputHash);
      throw new Error(`verification inputs changed during execution: ${planned.id}; rerun against stable inputs`);
    }
  };
  const recordPass = async (
    planned: VerificationPlanGroup,
    group: VerificationGroup,
    startedAt: number,
  ): Promise<void> => {
    await verifyStableInputs(planned, group);
    await writeSuccessfulReceipt(root, {
      schemaVersion: RECEIPT_SCHEMA_VERSION,
      groupId: group.id,
      inputHash: planned.inputHash,
      tier: group.tier,
      runner: group.runner,
      passedAt: new Date().toISOString(),
      durationMs: Date.now() - startedAt,
      observedHead: plan.observedHead,
      baseSha: plan.baseSha,
      changedPaths: plan.changedPaths,
    });
  };
  // Consecutive node-test groups run together; a command group runs alone, in manifest order.
  let pooled: Array<{ planned: VerificationPlanGroup; group: VerificationGroup }> = [];
  const runPooled = async (): Promise<void> => {
    const batch = pooled;
    pooled = [];
    if (batch.length === 0) {
      return;
    }
    const startedAt = Date.now();
    for (const { group } of batch) {
      console.log(`[vibe-verify] start group=${group.id}`);
    }
    const failedGroupIds = await runNodeTestGroups(root, batch.map(({ group }) => group));
    // Drop every failed group's receipt before anything below can throw.
    const failed = batch.filter(({ group }) => failedGroupIds.has(group.id));
    for (const { planned, group } of failed) {
      await invalidateReceipt(root, group.id, planned.inputHash);
    }
    for (const { planned, group } of batch.filter((entry) => !failed.includes(entry))) {
      // The receipt's duration is that of the pooled run that verified the group.
      await recordPass(planned, group, startedAt);
    }
    if (failed[0]) {
      throw new Error(`verification group failed: ${failed[0].group.id} (exit 1)`);
    }
  };
  for (const planned of runnable) {
    const group = byId.get(planned.id);
    if (!group) {
      throw new Error(`missing manifest group during execution: ${planned.id}`);
    }
    if (group.runner !== 'command') {
      pooled.push({ planned, group });
      continue;
    }
    await runPooled();
    const startedAt = Date.now();
    console.log(`[vibe-verify] start group=${group.id}`);
    const status = runCommandGroup(root, group);
    if (status !== 0) {
      await invalidateReceipt(root, group.id, planned.inputHash);
      throw new Error(`verification group failed: ${group.id} (exit ${status})`);
    }
    await recordPass(planned, group, startedAt);
  }
  await runPooled();

  // Later groups must not invalidate inputs used by earlier or reused groups.
  for (const planned of plan.groups) {
    const group = byId.get(planned.id);
    if (!group) throw new Error(`missing manifest group during execution: ${planned.id}`);
    await verifyStableInputs(planned, group);
  }
}

async function main(): Promise<void> {
  const options = await parseCliOptions();
  const { manifest, plan } = await createPlan(options);
  if (options.json) {
    process.stdout.write(`${JSON.stringify(plan, null, 2)}\n`);
  } else {
    printHumanPlan(plan);
  }
  if (options.planOnly) {
    return;
  }
  await executePlan(options.root, manifest, plan);
  if (!options.json) {
    console.log('[vibe-verify] ok');
  }
}

runMain(main, import.meta.url);
