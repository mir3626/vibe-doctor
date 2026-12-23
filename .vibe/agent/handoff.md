# Orchestrator Handoff — vibe-doctor

PROJECT NOT INITIALIZED.
This is the upstream template; downstream product work still requires /vibe-init.

## Current — main after v1.25.0 · 2026-12-23

- A downstream checkout exceeded 1 MiB in tracked path names alone. `vibe:verify:plan`
  stopped with `spawnSync git ENOBUFS` even for a product-only selection.
- [Verification](../harness/src/commands/verify.ts) now streams Git paths, includes both sides
  of moves and skips inventory for zero selected groups. Incomplete input cannot earn a receipt.
- [Regression tests](../harness/test/verification-runner.test.ts) failed before the change and
  passed after it. Windows full rerun of `npm run vibe:verify:release` passed all nine groups
  (657 passed, one skipped). A dashboard startup timeout in the first run passed in isolation
  and in the rerun with its existing limit. No version bump or tag. Last release remains v1.25.0.

## Previous — v1.25.0 released (Claude Opus 5.5 or later counts as SOTA by version) / 2026-12-22

- Owner directive from a downstream session (Claude Opus 5.6): add Opus 5.6 to the SOTA
  models, treat every Opus 5.5 or later as SOTA by a regular expression, and release upstream.
  `docs/release/v1.25.0.md` has the record.
- `harness-profile.mjs` reads the version in the model ID for the `anthropic` provider; no registry
  entry is needed. `VIBE_HARNESS_PROFILE=legacy` still wins. The `flagship` tier still resolves to
  `claude-opus-5-5`. Six seeded bugs caught.
- Verified: forced suite without an active model 660 tests / 0 fail, `vibe:verify:release` as
  claude-opus-5-6 652 tests / 0 fail, test-ui 2 of 2, typecheck, build and the audits exit 0. A
  dry-run sync of a v1.24.1 downstream against this tree reports no conflict.
- Published `v1.25.0` at `1154ed7d8191953acf2742e04f1181354b7f8912`; annotated tag object
  `359f4a53755ee839ce7b2353a6a0ed0bf79792f3`. Atomic push and exact remote refs verified. Main and tag
  CI passed (runs 51035119973 / 51035120219).
- One downstream synced 1.24.1 → 1.25.0 without a conflict: `vibe:verify:release` as claude-opus-5-6
  652 tests / 0 fail there, run locally. osint-stock-screener,
  sprite-generator and vibe-office not synced (not requested).
- Nothing pending.

## Previous — v1.24.1 released (an oversized handoff no longer blocks compaction) / 2026-12-09

- Owner directive from the osint-stock-screener session (Fable 5.2 on Astra): fix the PreCompact
  check and carry the fix upstream. There the handoff passed the 96 KB budget on 2026-12-08, the
  check exited 2 on `handoff.budget`, and two sessions had no compaction until they stopped with
  `Prompt is too long`; a manual `/compact` was refused. `docs/release/v1.24.1.md` has the record.
- `vibe-checkpoint.mjs` in PreCompact mode: an over-budget handoff warns (`systemMessage` with the
  sizes) and compaction continues; missing or unreadable state still blocks; the direct command
  still exits 1. Three tests, two seeded bugs caught. `.vibe/agent/README.md` and
  `re-incarnation.md` say what blocks and what warns. Gap row `gap-precompact-budget-deadlock`.
- Not changed: the warning reaches the user; nothing tells the agent the handoff is over budget.
- Verified: forced suite without an active model 659 tests / 0 fail, `vibe:verify:release` as
  gpt-6-astra 651 tests / 0 fail, test-ui 2 of 2, typecheck, build and the audits exit 0.
- Published `v1.24.1` at `8b315f547507083a234673e875dcf6912a396b96`; annotated tag object
  `16677885699a483077121ca46158f99727596127`. Atomic push and exact remote refs verified. Main and tag
  CI passed (runs 48238166398 / 48238167135).
- osint-stock-screener synced 1.24.0 → 1.24.1 with `--keep-local` (its commit `2d210ade`): the 21
  standing local edits kept, `harness-gaps.md` merged by hand, harness typecheck 0, `vibe:verify`
  678 tests / 0 fail, its remote harness job passed (run 48238724380; its product job fails as
  before, unrelated). sprite-generator and vibe-office not synced (not requested).
- Nothing pending.

## Previous — v1.24.0 released (the charter says which rules apply; evidence must show what the user will see) / 2026-11-20

- Owner directive from the downstream sprite-generator session (Fable 5.2 on Astra): apply that
  session's report on the harness, quality first, and release. The report is an impression from use,
  not a benchmark; `docs/release/v1.24.0.md` states what it rests on and what is not verified.
- `CLAUDE.md` 23.3 KB to 8.9 KB: which profile follows what, project rules, rules for every profile
  (with the new `HARNESS:evidence` section), Legacy charter last. The former Extensions are
  `docs/context/charter-extensions.md`, read on demand. `_common-rules.md` §14 is scoped to harness
  files. `vibe-rule-audit` and `vibe-context-audit` read the new shard.
- `vibe:sync` replaces a harness file without history that matches the installed version (first sync
  of a templated project: 21 false conflicts in sprite-generator).
- Verified: forced suite legacy 656 / 0 fail and Astra release 648 / 0 fail, test-ui 2 of 2, audits,
  four seeded bugs caught, sprite-generator dry-run without conflict.
- Published `v1.24.0` at `3f08623b19fd0d33d053d4d434e4de69c352b632`; annotated tag object
  `375852054ff45ff101eaea43db751a00beb19d4f`. Atomic push and exact remote refs verified. Main and tag
  CI passed `verify`, `astra` and `windows-contracts` (runs 44635518430 / 44635518636).
- sprite-generator synced 1.23.3 → 1.24.0 without a conflict (its local commit `cc03761`, branch
  `sprite-studio`, never pushed): harness typecheck, preflight, sync audit and Codex wrapper audit
  exit 0; its `CLAUDE.md` went from 24.2 KB to 9.9 KB with the project rules second. The project moved
  its assignment paragraph out of `SPRINT_ROLES` into its project block by hand. osint-stock-screener
  and vibe-office not synced (not requested).
- Open, recorded in `harness-gaps.md`: nothing checks that a legacy session reads the extensions
  (`gap-charter-inapplicable-to-profile`); the evidence rule is documentation
  (`gap-evidence-of-the-wrong-thing`). No legacy-profile session has run on the new layout.

## Previous — v1.23.3 released (browser close fixed in the harness helper) / 2026-11-19

- Published `v1.23.2` at `6b405ae6f25d940ff76d130f2bf1d459ddf6c26f`; annotated tag object
  `963adf9843a1b6c52162fbc6ee6eb58758b615ec`; main and tag CI passed (runs 44475957550 /
  44475957431). Its claim was too strong: in osint-stock-screener, right after a server restart,
  2 of 50 closes failed on Stagehand 4.4.0, and under a reproducible load (the pro-roundtrip group
  running beside the loop) 11 of 180 did: `taskkill exited with code 255`, mostly with `EBUSY` on
  the profile `lockfile`. Chrome exits; Stagehand has given up by then.
- v1.23.3: `openHeadlessPage()` owns the profile directory (`userDataDir`), counts a rejected close
  as closed once `browser.cdpUrl` refuses connections (rethrows after 10 s otherwise) and removes
  the profile with retries. Same load: 0 close failures in 120 cycles; one cycle timed out while
  opening (Stagehand init, 60 s), a path not touched. Three unit tests, three seeded bugs caught.
- Published `v1.23.3` at `dec31296da2c2fd04d95e1ea7b5ee71f702ac665`; annotated tag object
  `252acb1b98a68e8a6464ba7dc763897f44a38148`; main and tag CI passed (runs 44482301323 /
  44482301745).
- osint-stock-screener synced with `--keep-local`: `vibe:test-ui` 5 of 5, 60 closes under load
  with 0 failures, forced verification 673 tests / 0 fail.
- Downstream observation, nothing changed here: that repository ignores `.agents/` and
  `.claude/skills/*`, so harness tests that read synced skill files (the test-patterns index,
  three browser-smoke contract tests, one codex-skills test) pass locally and fail in its CI
  checkout. The sequential runner before v1.23.0 stopped at the first failing group and showed one
  of them; the pooled runner shows all five. It now tracks the Stagehand shard; the `.agents` file
  is its owner's call.
- Nothing pending.

## Previous — v1.23.2 released (Stagehand 4.4.0) / 2026-11-19

- The Stagehand UI test failed locally on Windows about three runs in ten (`ENOTEMPTY` while
  deleting the temporary Chrome profile). Cause in Stagehand 4.2.1: a launched browser was closed
  with `taskkill` only, then the profile was deleted once with no retry. 4.4.0 sends
  `Browser.close` over DevTools first (the first step proposed in the owner's
  browserbase/stagehand#3166, still open). Same loop: 3 failures in 40 closes on 4.2.1, 0 in 100 on
  4.4.0; close 4.2 s to 0.65 s; `vibe:test-ui` 20 of 20.
- The wrapper is unchanged; the dependency moves to `^4.4.0`. Dependencies are project-owned
  downstream, so each project updates its own Stagehand.
- osint-stock-screener: synced to 1.23.2 and its own Stagehand moved from 4.1.0 to 4.4.0 (article
  extractor checks passed; its server was restarted).

## Previous — v1.23.1 released (fewer processes, verification 3x faster) / 2026-11-19

- Published `v1.23.0` at `b2839b835216d809ba6fbbda95cecdbc60a43e4c`; annotated tag object
  `f43d7941281f13cbfb4bbd51a5d30aaece940cba`. Atomic push and exact remote refs verified. Main and
  tag CI passed `verify`, `astra` and `windows-contracts` (runs 44468358582 / 44468358594).
- The osint-stock-screener dry-run then showed the defect: v1.23.0 renamed
  `pro-roundtrip-cli.test.ts`, sync never deletes a retired file, and `verify` rejects an unowned
  test file. No downstream had synced. v1.23.1 keeps the old name as the `close` shard (five shard
  files) and records `gap-sync-retired-file` (open).
- Published `v1.23.1` at `0207b94a0208a085e72ed2a780ddfe5fedfd6bc1`; annotated tag object
  `f9f819e2644050e801c1f2c4adb48a682ee02daf`. Atomic push and exact remote refs verified. Main and
  tag CI passed `verify`, `astra` and `windows-contracts` (runs 44469805223 / 44469805440).
- osint-stock-screener synced 1.22.0 → 1.23.1 with `--keep-local` (its commit `c8cab534`): 21
  standing local harness edits kept, its three local patches now match upstream, and its forced
  verification passed (670 tests / 665 pass / 5 skip / 0 fail, Fable 5.2 on Astra). Its local
  harness-gaps ledger admits terminal dispositions only, so the open `gap-sync-retired-file` row
  was not ported there. vibe-office not synced (not requested).
- Open: `gap-sync-retired-file` (sync cannot retire a harness file); further speed needs fewer processes again (one pinned bridge reader per Pro command, about 800
  fewer in the suite) or a config-audit hook that starts node directly (about 320 ms).

### v1.23.0 scope

- Owner directive from the downstream osint-stock-screener session: speed the harness up with its
  function kept. Measured first: the forced suite took 458-479 s and was bound by process creation
  (one Pro roundtrip test file started 12,609 child processes; 6, 11 and 20 workers took the same
  time), so the work removes processes instead of adding workers.
- pro-roundtrip reads Git objects with `git cat-file --batch` (blob: 4 processes to 1; snapshot: one
  listing and one batch call), the pinned protocol files with one call and their history with one
  `--full-history` call when that proves the per-file answer; every fast path leaves anything else,
  and every error, to the previous per-file commands. `verify` runs consecutive test groups in one
  runner with per-file attribution. Nine npm scripts use `node --import tsx`. context-audit walks
  only where a glob reference can match.
- Behavior changed on purpose: the statusline model warning compares harness profiles (owner
  directive); dashboard port discovery also skips `EACCES`; protocol history passes `--no-follow`
  (v1.22.0 rejected a second protocol generation under `log.follow=true`).
- Evidence in `~/.claude/limit-break/20261119-1119-vibe-doctor-harness-speed-measure/`: forced suite
  479/467/458 s before, 139/142/156/170/167 s after (five consecutive green runs); the 647 tests of
  v1.22.0 unmodified on the new code fail only the rewritten statusline warning test; thirteen
  seeded bugs each fail a test; old and new protocol verification agree on 23 histories.
- Owner accepted the size: source +304 and tests +131 net lines against the +150 guideline.

## Previous — v1.22.0 released (sync B4 and skill-authoring fixes) / 2026-11-04

- Published `v1.22.0` at `8bb9f6a9edbcea9128e1b4c93f126302a751571b`; annotated tag object
  `53f45373fd2b52343d217c4a8c645c0c86192bb3`. Atomic push and exact remote refs verified.
  Release main and tag CI passed `verify`, `astra` and `windows-contracts`
  (runs 41785252447 / 41785252524).
- vibe-office synced 1.21.0 → 1.22.0 with the new sync code run directly (`--ref v1.22.0
  --keep-local`): CLAUDE.md kept CHARTER and FREEZE-POSTURE local and reported EXTENSIONS (its
  sharding) as a conflict kept local, byte-identical to before; settings `hooks` (rm guard) kept
  local without a conflict. Six B1/B2 harness files kept local with this release's contents lists
  ported by hand. Not committed there (vibe-office has other uncommitted work).
- The vibe-office chairman approved the recommended set from his skill audit against Anthropic's
  skill-authoring rules (vibe-office `docs/reports/skill-7-rules-audit-2026-11-04.html`, D20).
- B4 fixed: sync records each harness section's and key's hash (`sync-hashes.json` `regions`) and
  compares base, local and upstream; a section or key changed on both sides is a conflict whose
  accept or skip still merges the file; the first sync without history clones the installed version
  as the base; `--keep-local` keeps the local side of every conflict without a terminal.
  `sync.test.ts` 59/59 (9 new). Gap `gap-sync-silent-hybrid-overwrite` covered.
- Docs: contents lists on ten long references, one-level references, the mechanical-overrides
  sentence, sprint-mode asks once, "when to use" descriptions, check-fix-rerun lines, vibe-init
  install lines, sprint-planner model comment, persona lines removed. Release notes
  `docs/release/v1.22.0.md`.
- Local release verification with every release file staged, evidence in `.tmp/release-1.22.0/`:
  legacy profile (no model override) nine groups, 647 tests / 646 pass / 1 skip / 0 fail; Astra
  profile (`claude-opus-5-5[1m]`) nine groups, 639 tests / 637 pass / 2 skips / 0 fail. Build,
  Stagehand UI 2/2, tracked wrapper, shard, sprint-mode, sync and config audits and checkpoint passed.
- Open: B1/B2 (rm guard, CLAUDE.md sharding) still downstream-only, so vibe-office reports them as
  conflicts every sync until they ship here; osint-stock-screener not synced (not requested).
- Working tree clean since 2026-11-05 (chairman: "추천대로 정리"): `tokens.json` back to the template
  state, the Aug–Sep drafts and reports moved to `../vibe-doctor-notes/` (paths kept, README there),
  `.tmp/` release evidence kept on disk and listed in `.git/info/exclude`.

## Previous — v1.21.1 released (Write() deny-rule warnings) / 2026-11-04

- Published `v1.21.1` at `b2e69ecb1d3f32393ff44915fed30007655a4211`; annotated tag object
  `10a0991f67bd58334321d4cbfa2bbd2247b190c6`. Atomic push and exact remote refs verified.
  Release main and tag CI passed `verify`, `astra` and `windows-contracts`
  (runs 41775568835 / 41775568630).
- User asked (2026-11-04) to carry the osint-stock-screener fix upstream and cut a version.
  Claude Code warns at startup that `Write(path)` deny rules never match (use `Edit(path)`).
  The extended preset drops `Write(.env*)`, `Write(secrets/**)` and
  `Write(config/credentials.json)`; the `Edit(...)` twins stay, so protection is unchanged.
  `vibe-sprint-mode` now strips those three legacy lines on `on`/`off` (new regression test).
- Local release verification, evidence in `.tmp/release-1.21.1/`: legacy profile (no model
  override) nine groups, 638 tests / 637 pass / 1 skip / 0 fail; Astra profile
  (`claude-opus-5-5[1m]`) nine groups, 630 tests / 628 pass / 2 skips / 0 fail. Build,
  Stagehand UI 2/2, sync/config/wrapper/four shard/sprint-mode audits and checkpoint passed.
- Downstreams are not synced to 1.21.1 (not requested). osint-stock-screener already carries
  the preset change by hand (`abc9f812` on `improve/post-refactor-all`) and its local
  settings were cleaned; vibe-office still has the three lines until it syncs.
- Preserve the upstream tokens edit and unrelated untracked inputs.

## Previous — v1.21.0 released and both downstreams synced / 2026-10-30

- Published `v1.21.0` at `7c288d9a2e4b39de5a53dbe14ba0efe4d11a3051`; annotated tag object
  `14ae13bb83a21fb2b81622d67181df58d5f84b65`. Atomic push and exact remote refs verified.
  Release main and tag CI passed `verify`, `astra` and `windows-contracts`
  (runs 40832363288 / 40832363315).
- Content (`39c8829`): the speed-quality pace (`docs/context/orchestration.md` §9), Claude
  Opus 5.5 delegation routing, the owner-facing interview, and the legacy LOC target and
  escalation fixes. Approval gates and the human default mode stay (user decision).
- Local release verification: nine groups, 637 tests / 636 pass / 1 skip / 0 fail; build,
  Stagehand UI 2/2, tracked wrapper/shard/sprint-mode/sync/config audits, checkpoint and
  UTF-8 checks passed.
- `vibe-office/main` pushed at `aeda9cd8d19c151b842cb0bcff1dd209084ed7f9` (this sync, on
  `05757b6`, its own pace lever: office setting, composer choice, plan-card line). Astra
  verification: nine groups, 636 tests / 631 pass / 5 skips / 0 fail; bootstrap, sync
  audit, checkpoint and encoding passed. The three conflicted files this release changes
  merged three-way; the other three local conflicts, the CLAUDE.md shards (plus one pace
  pointer), the rm guard and the role configuration were kept.
- `osint-stock-screener/improve/post-refactor-all` pushed at
  `a932d271a06979ddb46e985d632eeb943285300e` (user asked on 2026-10-30). Astra
  verification: nine groups, 656 tests / 651 pass / 5 skips / 0 fail; bootstrap, sync
  audit, checkpoint and encoding passed. The release's changes were merged three-way onto
  its three touched local conflicts and CLAUDE.md/AGENTS.md; the other 18 conflicts,
  project configuration and the owner's two untracked files were kept.
- Downstream CI runs 40917026130 (office) and 40918988261 (osint) were again blocked before
  any step by GitHub account payment/spending restrictions; no billing settings changed.
- Preserve the upstream tokens edit and unrelated untracked inputs. Other harness work
  remains in `docs/plans/downstream/vibe-office-queue.md`.

## Previous — v1.20.1 released and both downstreams synced / 2026-10-20

- Published `v1.20.1` at `088bc3284b3c4e6fcb7f4da12542447b4a4cbcf6`;
  annotated tag object `fba2c268bbef3ad5fdf476ebab4ee3417c885ddb`.
  Atomic push and exact remote refs verified. Release main and tag CI
  passed `verify`, `astra` and `windows-contracts` (runs 39379467422 / 39379467205).
- Codex-only global `limit-break` skill/playbook updated at
  `C:/Users/Tony/.codex/skills/limit-break/`; validation and fresh discovery passed.
  Claude's copy and explicit-only invocation metadata were preserved. Compact
  proposals have no exemplar quota. Interpretation checks are not a quality A/B.
- Astra evidence planning applies only to material uncertainty or outcome claims.
  Routine edits and known-cause repairs retain normal checks without a new phase,
  document, reviewer, tool or approval gate.
- Local release verification: all nine groups, 625 tests / 624 pass / 1 skip /
  0 fail; build, UI 2/2, tracked wrapper/shard/sync/config audits and encoding passed.
- `vibe-office/main` pushed at `2284c8980acaa92f3dce322717c011a7855cbdc6`;
  Astra verification: nine groups, 624 tests / 619 pass / 5 skips / 0 fail.
- `osint-stock-screener/improve/post-refactor-all` pushed at
  `7f8b8d75d4fada9738091e4a9c92a461bb6bff4a`;
  Astra verification: nine groups, 644 tests / 639 pass / 5 skips / 0 fail.
- Both downstreams use the exact published guidance and aligned `1.20.1` metadata.
  Exact origin branch refs, bootstrap, sync audit, checkpoint, encoding and baseline
  preservation checks passed. Six office conflicts and 21 osint conflicts plus
  hybrid overrides were retained, including document shards, hooks and providers.
- Office is clean. Osint's original session-log/sprint-status edits and untracked
  owner-decisions JSON remain; only our single log entry was staged. Upstream's
  original tokens edit and unrelated untracked files remain outside this release.
- New downstream CI runs 39381258586 / 39381284356, like their pre-sync baselines,
  were blocked before any step by GitHub account payment/spending restrictions.
  Next external action: resolve that account restriction, then rerun those CIs;
  product CI was not executed and no billing settings were changed.
- Evidence/backups: `.tmp/ambition-update-20261020/`, `.tmp/release-1.20.1/`, and
  each downstream's `.vibe/sync-backup/2026-10-20T06-18-*` or `06-19-*`.
  Other harness work remains in `docs/plans/downstream/vibe-office-queue.md`.

## Previous — v1.20.0 published; vibe-office on 1.20.0 / 2026-10-13

- Source: vibe-office dogfooding. After its v1.17.1 sync, vibe-office classified all 34 harness-owned
  changes it had made (A: general, B: needs generalizing, C: project-only). The user chose no fork:
  general fixes go upstream as releases. The queue for what remains is
  `docs/plans/downstream/vibe-office-queue.md` (B1 rm guard, B2 CLAUDE.md sharding, B3 Claude-session
  env, B4 silent hybrid overwrite on sync).
- v1.18.0 (commit `7994e38d3d1d2cad220ca3d5f3e0501665af23b8`, tag object `8336e38bcb7090007dc1874bef4ea43626035012`):
  group A — Claude Opus 5.5 Astra eligibility, astra-rules state contract, PreCompact snapshot to
  git-ignored `.vibe/runs/`, config-audit only after git add/commit, Astra statusline risk count,
  downstream `scripts.test` test fix, vibe-init lite start, iteration carryover, harness-gaps rows.
  Remote CI failed on template hygiene (queue doc at the top of `docs/plans/`; the local release check
  ran before the file was tracked).
- v1.18.1 (commit `4a08575de16ea78239879d992e6da948a5666dc0`, tag object `2c3de32f38fa7f03289e877f66382883504b0410`):
  queue doc moved to `docs/plans/downstream/`; CI green.
- v1.19.0 (commit `76e5e5fdeb7748b94206445c1333f5b08ccd80bc`, tag object `d08080625d35a25db36c75b05665ac62eb398e5b`):
  answers the osint-stock-screener handoff (converged sync files are not conflicts, statusline
  model-switch warning, unregistered strong Claude models stay legacy), `vibe:sync --json` stdout clean,
  Stagehand ^4.2.1. Forced release verify neutral 626/625/1 skip, Opus 5.5 Astra session 618/616/2 skips,
  vibe:test-ui 2/2; CI green.
- v1.20.0 (commit `2a5b53ee633f9ec06175e6c6a868819b080f8dc2`, tag object `6873019b61f872e5cd64e80197759bc0d8a1f497`): deterministic
  PowerShell runs (`vibe:ps`, the user's request from vibe-office): code from a file, data only through env JSON,
  code read as UTF-8, typographic quotes/dashes outside comments refused with exit 65. Forced release verify
  neutral 640/639/1 skip, Opus 5.5 Astra session 632/630/2 skips; CI green (verify, astra, windows-contracts).
  After the tag, `vibe-ps.mjs` was found in the `core` test group's patterns too (an edit-script slip);
  removed on main, ships with the next release.
- Downstream: vibe-office synced to 1.20.0 at `42d28c1` (6 conflicts merged; CLAUDE.md sharding and the
  rm-guard PreToolUse hook restored again — B4). Earlier: vibe-office synced to 1.19.0 at `415afaf` with the upstream v1.19.0 sync code from the GitHub
  tag (14 conflicts merged; CLAUDE.md sharding and the rm-guard PreToolUse hook restored by hand — B4).
  osint-stock-screener is still on its own A1 copy and has not synced.
- Pitfalls found: this working tree holds 21 harness files with stale CRLF line endings (the index is LF),
  so `--from <this checkout>` copies CRLF bytes downstream; sync from the tag instead. Stage every
  release file before `vibe:verify:release`; template-hygiene checks tracked files only.

## Previous — v1.17.1 published; downstream osint + vibe-office on 1.17.1 / 2026-09-22

- v1.17.1 hotfix published (commit `a95b4d5b5b87634150723de88565ac8eabc3781e`, tag object
  `00299f51903e56947bda187b6f35c7871e0e1781`): v1.17.0 CI failed on one Pro roundtrip CLI test that
  asserted the zod 3 issue message for a missing classification key; the assertion now accepts the
  zod 4 code too. Full forced verify passed (622 / 621 / 1 skip / 0 fail). Downstream re-synced with the
  same recipe: osint `0294d756` (21 customizations restored) and vibe-office `8a06562`, both pushed.

- v1.16.0 is published: release commit `5d5743c7739ce9618647d5d0affe1c19fd7b471c`, annotated
  tag object `1c8ba07a23fc9d39f91d5f639eafa6362a98e09b`, atomic origin main+tag push verified.
  Keep the tag immutable. The user then asked to stop before any further deployment.
- v1.17.0 is published (commit `ac705a4361ebe7411896cfe7f0943af17a4369fc`, tag object
  `237e09bc47b21df0a4c68d3a9e6d06e2ef2138f5`, atomic main+tag push). Contents: (1) harness runtime on `zod@^4.6.5` with `zod-to-json-schema` removed; `vibe:gen-schemas`
  uses native `z.toJSONSchema` (draft-07, input side, inlined reuse, preprocess unwrapped) inside the
  old `$ref`/`definitions`/`$schema` envelope; 13 regenerated schemas are semantically equivalent
  (0 findings after `$ref` resolution), source changes limited to `z.record(z.string(), ...)` ×7 and
  `ZodType`; the three Pro protocol schema files changed bytes, so the protocol namespace derives a
  new generation downstream (by design). (2) `/vibe-sync` section-merge parses described markers
  (`BEGIN:SPRINT_ROLES (...)`), discovers nested blocks and re-applies preserved sections in a second
  pass (vibe-office role table loss). (3) `vibe-session-log-sync` keeps `[decision][tag]` clusters
  contiguous and canonicalizes spaced ones, with tolerant init-ready / preflight planner-skip gates.
  Dry-run merge of the real vibe-office CLAUDE.md preserved its role table and PROJECT:custom-rules
  while harness sections took upstream. Full forced verify was skipped by user directive for this release.
- Downstream smart-merge upgrades (run with the upstream v1.17.0 sync code so the fixed section-merge applied):
  osint-stock-screener 1.15.5->1.17.0 committed `7b2839b76e05c8d59852bb3541815d01b395c30f` and pushed to
  origin/improve/post-refactor-all (18 customizations restored, 3 files 3-way merged, Codex mirror re-synced,
  stagehand devDep added, @playwright/test kept for the product smoke); vibe-office ->1.17.0 committed
  `3b59cbc4ff06c6d3966dc0c231c1cea815e17f1e` and pushed to origin/main. Root zod stays ^3 in both; the user migrates product code to zod 4
  and `vibe:gen-schemas` works only after that. A zod/v4 subpath compatibility patch was drafted and dropped.
- vibe-office facts after the sync: harness 1.17.0, `@browserbasehq/stagehand` in devDependencies,
  `vibe:test-ui` on the Stagehand wrapper, browserSmoke enabled with `dist/web`, root zod ^3 (user
  migrates), and its `origin` remote now points at the vibe-office repository (it pointed at vibe-doctor
  earlier in the day; the user corrected it before the push).
- Original v1.16.0 context: user directive to replace Playwright with Stagehand. The Codex quota
  was exhausted, so the Orchestrator (Claude Fable 5.1) wrote the source directly under the
  recorded `[decision][orchestrator-hotfix]`; the Planner (fable, fresh context) prompt at
  `docs/prompts/sprint-stagehand-migration.md` served as the self-QA checklist and caught three
  corrections (sprint-mode retirement list, 1.7.0 fixture, conventions marker rewrite).
- v1.16.0 shipped 38 tracked changes, 5 retired Playwright files and 7 new files (shared
  `scripts/lib/stagehand-browser.mjs`, `vibe-stagehand-test.mjs`, `test/stagehand/dashboard-report.test.ts`,
  `stagehand-wrapper.test.ts`, `migrations/1.16.0.mjs`, `test-patterns/typescript-stagehand.md`,
  `docs/release/v1.16.0.md`); devDependencies swapped `@playwright/test` for `@browserbasehq/stagehand@^4.1.0`.
- v1.16.0 was verified outside any sandbox: harness typecheck, build, generated-schema check, forced
  `vibe:verify` (9 groups, 618 tests / 617 pass / 1 conditional skip / 0 fail incl. 59 Pro), sync /
  sprint-mode / four shard / codex-wrapper (working-tree) / config / rule audits, real `vibe:test-ui`
  on system Chrome (2/2, 12.8 s, screenshots in `.tmp/stagehand-20260922/evidence/`), real
  `vibe:browser-smoke` against a local fixture (pass, console-error fail, missing-selector timeout,
  HTTP 404, unreachable server, disabled, not-installed exit 2), zero leftover Chrome processes.
  `vibe:codex-wrapper-audit -- --tracked` and remote CI need the files staged/committed first.
- Stagehand v4 facts that shaped the code (verified): `browser.context` needs `Stagehand.create`
  (no `model` required, `logging: off`); Chrome auto-detected per platform or `CHROME_PATH`; console
  events are raw CDP `Runtime.consoleAPICalled`; `waitForSelector` is CSS/XPath only, so the smoke
  runner polls `locator().count()/isVisible()`; a refused connection resolves `goto` with a
  `chrome-error://` page instead of throwing. See `.tmp/stagehand-20260922/stagehand-v4-api.md`.

## Scope and preservation

- Historical artifacts intentionally still mention Playwright: old release notes, migrations
  1.7.0/1.7.13, the 1.7.0 migration fixture in `sync.test.ts`, the legacy clause in `qa.ts`, the
  retirement list in `vibe-sprint-mode.mjs`, and the 1.16.0 migration itself.
- Local reports, plans, prompts, archive, tokens.json and `.tmp/` evidence remain unstaged and are
  not template payload. No product experiment or Pro lifecycle write was made; the two downstream
  syncs above are the only downstream changes.
- Downstream sync recipe that worked (reuse for other projects): run the upstream sync code from the
  downstream root (`node --import tsx <vibe-doctor>/.vibe/harness/src/commands/sync.ts --dry-run --json`,
  then `--force`), snapshot conflicted files first, 3-way merge them afterwards
  (`.tmp/stagehand-20260922/downstream/smart-merge.mjs`: ours snapshot / base = previous tag / theirs =
  synced file), re-copy merged `.claude` shards to their `.codex` mirrors, then install
  `@browserbasehq/stagehand` (keep `@playwright/test` only for product suites); Chrome must be installed
  (or `CHROME_PATH` set). osint keeps browserSmoke.policy=off and ignores several `.claude/skills` dirs,
  so stage with `--ignore-errors --pathspec-from-file`.

## Next steps

1. Confirm remote CI for v1.17.1 (v1.16.0 CI passed incl. the Linux Stagehand UI run; v1.17.0 failed only on
   the zod-message assertion fixed in v1.17.1).
2. Downstream zod 4 migrations (product code + root `zod@^4`, drop `zod-to-json-schema` where only the
   harness used it) are user-owned; until then `vibe:gen-schemas` fails downstream with zod 3.
3. Do not recreate or move v1.17.1, v1.17.0, v1.16.0, v1.15.5 or any prior published tag.
