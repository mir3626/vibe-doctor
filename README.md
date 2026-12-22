# vibe-doctor — AI Sprint Orchestration Template

> 새 프로젝트마다 프롬프트와 규칙을 다시 깔지 않고, `git clone` 후 바로 같은 프로세스와 품질 기준으로 바이브 코딩을 시작할 수 있게 하는 베이스 템플릿.

기본 nominal 구성은 **Claude Code (Opus)** 를 메인 Orchestrator로, **Codex CLI** 를 Generator로 사용하는 **Phase 0 → Sprint → Report → Iterate** 사이클입니다. 동시에 Codex와 직접 대화하며 업스트림 하네스를 유지보수하는 **Codex Orchestrator maintenance mode**도 지원합니다. 네이티브 소크라테스식 인터뷰로 도메인 전문가 수준의 기획을 강제하고, Sprint 완료 시 HTML 보고서를 자동 생성/오픈하며, 누적 iteration 흐름을 한 눈에 따라갈 수 있게 합니다.

> ⚠️ **템플릿 주의**: `docs/context/product.md` 와 `docs/context/architecture.md` 는 의도적으로 플레이스홀더 상태입니다. **`git clone` 직후 `/vibe-init` 을 먼저 실행**해서 프로젝트 맥락을 채운 뒤 개발을 시작하세요. 플레이스홀더 상태로 Sprint 를 돌리면 Orchestrator/Planner 가 맥락 없이 작업하게 됩니다. v1.5.16부터 `/vibe-sync` 와 legacy sync bootstrap 도 init 전 실행을 중단하고, v1.5.17부터 statusline/dashboard/report 는 init 전 템플릿 sprint 상태를 숨깁니다.

---

## Latest Highlights

### v1.25.0 (2026-12-22) - Claude Opus 5.5 and every later Opus count as SOTA by version

- Claude Opus 5.6 fell back to the Legacy profile because only the exact ID `claude-opus-5-5` was registered. The profile now reads the version in the model ID: Opus 5.5 or later (`claude-opus-5-6`, `claude-opus-6`, ...) always gets the Astra profile, with no registry entry and no release here for each new Opus. Opus 5.4 and earlier, Sonnet, Haiku and unregistered models are unchanged, and `VIBE_HARNESS_PROFILE=legacy` still forces Legacy.
- See [docs/release/v1.25.0.md](docs/release/v1.25.0.md).

### Previous: v1.24.1 (2026-12-09) - An oversized handoff no longer blocks compaction

- A handoff over its 96 KB budget made the PreCompact check refuse compaction, and a session that cannot compact has no room left to trim the file. The check now warns about the size and lets compaction continue. Missing or unreadable state still blocks, and `npm run vibe:checkpoint` still fails on an over-budget handoff.

### Previous: v1.24.0 (2026-11-20) - The charter says which rules apply; evidence must show what the user will see

- `CLAUDE.md` opens with which profile follows what (23.3 KB to 9 KB; the role, trigger and Sprint detail moved to `docs/context/charter-extensions.md`). A new section for every profile says what evidence has to show. The §14 wiring table is for harness-file changes. A first sync no longer reports unmodified files as conflicts.

### Previous: v1.23.3 (2026-11-19) - The harness closes its browser reliably on Windows

- v1.23.2 was too optimistic: under load Stagehand 4.4.0 still rejected 11 of 180 closes (`taskkill exited with code 255`, `EBUSY` on the profile lock) although Chrome exits. The harness browser helper now owns the Chrome profile directory, counts a rejected close as closed once the DevTools endpoint is gone, and removes the profile with retries: 0 close failures in 120 cycles under the same load.

### Previous: v1.23.2 (2026-11-19) - Stagehand 4.4.0 makes the Windows browser-close failures rare

- On Windows the harness UI tests failed in teardown about three runs in ten: Stagehand 4.2.1 killed Chrome and deleted its temporary profile at once (`ENOTEMPTY`), after a 3 second wait per browser. Stagehand 4.4.0 asks Chrome to exit over DevTools first. Same loop on a quiet machine: 3 failures in 40 closes before, 0 in 100 after, and a close takes 0.65 s instead of 4.2 s. Under load it still fails; v1.23.3 fixes that in the harness. Dependencies are project-owned, so run `npm install -D @browserbasehq/stagehand@^4.4.0` downstream.

### Previous: v1.23.1 (2026-11-19) - The former CLI suite file keeps its name

- v1.23.0 renamed a harness test file, and sync never deletes a file upstream dropped, so each downstream would have kept the old file and failed verification with "unowned root harness tests". The old name is now a shard of the suite. Use v1.23.1 instead of v1.23.0.

### Previous: v1.23.0 (2026-11-19) - Verification three times faster by starting fewer processes

- The harness suite was bound by process creation, not test logic: one Pro roundtrip test file started 12,609 child processes. `pro-roundtrip` now reads Git objects in batches (a real `vibe-pro-go` command starts about a fifth of the processes), `verify` runs consecutive test groups in one runner, nine npm scripts start with `node --import tsx` instead of `npx tsx`, and `vibe-context-audit` walks only where a glob reference can match. Forced suite on one Windows machine: 467 to 156 seconds (medians); the config-audit hook 1,077 to 464 ms. `claude-fable-5-2` joins the Astra profile. See `docs/release/v1.23.0.md`.

### Previous: v1.22.0 (2026-11-04) - Sync keeps downstream edits in harness sections and keys

- `vibe:sync` used to overwrite a downstream edit in a harness section of `CLAUDE.md` or a harness key of `.claude/settings.json` without a word. It now remembers each harness section and key, keeps one only the project changed, and reports one both sides changed as a conflict whose accept or skip still keeps the project sections; `--keep-local` keeps the local side of every conflict in a run without a terminal. The skills also got contents lists on long references, one-level references, "when to use" descriptions and check-fix-rerun lines, and `/vibe-sprint-mode` asks for a tier once instead of every Phase. See [release notes](docs/release/v1.22.0.md).

### Previous: v1.21.1 (2026-11-04) - No more Write() deny-rule warnings

- The extended sprint-mode preset no longer ships `Write(.env*)`, `Write(secrets/**)` or `Write(config/credentials.json)` deny rules. Claude Code never matches a `Write(path)` deny rule and warned about each one at startup; the `Edit(path)` rules that actually block file writes stay. `/vibe-sprint-mode on` and `off` also drop those three lines from an existing `.claude/settings.local.json`. See [release notes](docs/release/v1.21.1.md).

### Previous: v1.21.0 (2026-10-29) - Speed-quality pace and an owner-facing interview

- Every request runs at speed, balanced or quality (`docs/context/orchestration.md` §9): the request's own words decide first, then `.vibe/config.json` `pace`, the user's effort and the model profile. The agent records the pace instead of asking; speed keeps the 3-5 Sprint MVP, balanced and quality size Sprints by user value, and quality also looks at visible output. Claude Opus 5.5 now gets the Astra workflow from the delegation template too, and the interview asks non-developers only what they know, with a recommended answer for the rest.

### Previous: v1.20.1 (2026-10-20) - Evidence planning where acceptance needs it

- Astra connects primary inputs, material assumptions, methods and observable outcomes when a task's acceptance needs deeper evidence. Routine edits and known-cause repairs keep their usual targeted checks; no extra phase, document, reviewer or approval gate is required. See [release notes](docs/release/v1.20.1.md).

### Previous: v1.20.0 (2026-10-13) - Deterministic PowerShell runs

- `npm run vibe:ps -- <file.ps1> [args...]` runs PowerShell with the code in a file and every piece of text as data (arguments, `--param`, `--param-file`, `--env`), so quotes, `$`, backticks, spaces, typographic quotes/dashes and Korean reach the script unchanged on Windows PowerShell 5.1 and PowerShell 7. The code is read as UTF-8 whether or not it has a BOM, and typographic quotes/dashes outside comments are refused before anything runs. See [release notes](docs/release/v1.20.0.md).

### Previous: v1.19.0 (2026-10-13) - Converged sync files, model-switch warning and Stagehand 4.2.1

- `/vibe-sync` no longer reports a harness file as a conflict when its local bytes already equal the new upstream file, so downstream patches that upstream released sync cleanly. `--json` keeps stdout to the plan.
- The statusline warns when `VIBE_ACTIVE_MODEL` names a different model than the one Claude Code reports (harness commands keep the declared model's profile until it changes). Unregistered strong Claude models stay legacy until a same-condition comparison registers them. Harness browser tests move to Stagehand 4.2.1. See [release notes](docs/release/v1.19.0.md).

### Previous: v1.18.1 (2026-10-13) - Template hygiene hotfix

- The downstream queue document added in v1.18.0 moves to `docs/plans/downstream/`, fixing the v1.18.0 CI template-hygiene failure; no runtime change. See [release notes](docs/release/v1.18.1.md).

### Previous: v1.18.0 (2026-10-13) - Claude Opus 5.5 Astra profile and downstream dogfood fixes

- Claude Opus 5.5 uses the Astra execution contract through the model registry (`claude-opus-5-5`, `[1m]` is the same model; Claude 4.x and earlier, Sonnet and Haiku stay legacy). The contract now defines restart state and marks sprint-status, iteration-history and pendingRisks as legacy-only.
- PreCompact writes its git snapshot to git-ignored `.vibe/runs/` instead of tracked handoff state; config-audit runs only after `git add` / `git commit`; the Astra statusline counts only open audit findings; a downstream-only test failure on `scripts.test` is fixed.
- vibe-init gains a lite start for short-lived repositories, and iteration history accepts an optional `carryover`. See [release notes](docs/release/v1.18.0.md).

### Previous: v1.17.1 (2026-09-22) - zod 4 error-message assertion hotfix

- The Pro roundtrip CLI test that asserted a zod 3 issue message now accepts the zod 4 form, fixing the v1.17.0 CI failure; no runtime change. See [release notes](docs/release/v1.17.1.md).

### Previous: v1.17.0 (2026-09-22) - zod 4 runtime, nested role-table preservation, contiguous session-log tags

- The harness runtime moves to `zod@^4`; `vibe:gen-schemas` uses zod's native `z.toJSONSchema` (zod-to-json-schema removed) and the 13 regenerated schemas are semantically equivalent. The Pro protocol schema bytes changed, so bridges derive a new content-addressed namespace generation.
- `/vibe-sync` section-merge now parses markers with a trailing description (`<!-- BEGIN:SPRINT_ROLES (...) -->`) and re-applies preserved sections nested inside upstream-owned blocks, so the CLAUDE.md role table survives a sync.
- `vibe-session-log-sync` keeps `[decision][tag]` clusters contiguous (and canonicalizes spaced ones); init-ready and preflight tag gates tolerate hand-edited spacing. The template `harnessVersionInstalled` now tracks the released version. See [release notes](docs/release/v1.17.0.md).

### Previous: v1.16.0 (2026-09-22) - Stagehand replaces Playwright

- Harness UI tests (`npm run vibe:test-ui`) and the opt-in browser smoke (`npm run vibe:browser-smoke`) now run on [Stagehand](https://github.com/browserbase/stagehand) v4 against the Google Chrome already installed on the machine. No Playwright browser download, and no LLM key for the deterministic harness paths.
- The `ts-playwright` test-pattern shard becomes `ts-stagehand`, documenting Playwright-style locators plus opt-in `act` / `observe` / `extract`. Migration 1.16.0 removes retired Playwright harness files downstream when they are unmodified and re-points the conventions shard links. See [release notes](docs/release/v1.16.0.md).

### Previous: v1.15.5 (2026-09-22) - Bounded review inputs and missing-event diagnostics

- Review helper stdout is capped at 64 KiB with source references, byte sizes and omission counts. Full source collection and opt-in detection inputs stay intact.
- Unsupported active event headings and malformed bullets now produce line-numbered warnings, helping reviewers find terminal records omitted from recent entries. See [release notes](docs/release/v1.15.5.md).

### Previous: v1.15.4 (2026-09-09) - Astra role execution and prompt alignment

- Astra Sprint completion and commit treat counter-only audit reminders as advisory while preserving actual findings and legacy rollback gates.
- Role model settings now reach the actual child invocation. Init, Planner and coder prompts separate verified Astra behavior from preserved legacy procedures and keep task scope authoritative.
- See [profile usage](docs/guides/astra-profile.md) and [release notes](docs/release/v1.15.4.md).

### Previous: v1.15.3 (2026-09-09) - Current review evidence and checkout-safe skills

- Review reads recent active log entries by timestamp, including legacy preamble/tail entries, without rewriting source records or including archived sections.
- `vibe:codex-wrapper-audit -- --tracked` checks shared runbooks and transitive shards against the Git index; CI uses it to catch files that exist only locally. See [release notes](docs/release/v1.15.3.md).

### Previous: v1.15.2 (2026-09-09) - Pro tests follow patch impact

- Ordinary harness tests and push/PR CI select changed groups. Unrelated shared helpers no longer start Pro Git/worktree tests or invalidate their passing receipts.
- Pro dependencies, unknown-impact fallbacks and explicit full/release verification retain coverage. See [release notes](docs/release/v1.15.2.md).

### Previous: v1.15.1 (2026-09-07) - Windows CI preload correction

- Windows CI loads the same hidden-child-process preload as the harness verifier. This corrects two CI setup failures without changing runtime behavior or the Astra compatibility boundary. See [release notes](docs/release/v1.15.1.md).

### Previous: v1.15.0 (2026-09-07) - Model-selected workflows and shared runtime correctness

- GPT-6 Astra and explicitly verified successors use a short execution contract with on-demand context and fewer role/interview/QA ceremonies. Lower and unknown models retain their prompts and workflow obligations.
- All models share accurate verification inputs, nested test discovery, strict success receipts, cached static audits, single-execution Codex transport and Windows UTF-8/exit-code fixes. Failed tasks are not replayed automatically, even with `CODEX_RETRY` set.
- Model resolution and interview kernels are shared; requested model/effort remain distinct from unconfirmed effective values. Project ownership, durable Pro binding and approval integrity remain intact. See [profile usage](docs/guides/astra-profile.md) and [release notes](docs/release/v1.15.0.md).

### Previous: v1.14.0 (2026-08-31) - Deterministic goal ownership and safe Pro operator close

- Standalone `$vibe-goal-iterate` now records a durable execution binding, so an unrelated ambient Pro pointer cannot hijack Sprint completion or report routing. Exact Pro bindings and legacy records remain fail-closed.
- Bare `$vibe-pro-go` is now local-pointer inspection only and always reports `scaffoldingCreated: false`; remote selection, sync, bootstrap, start, and packet/worktree creation require an explicit command or qualified selector.
- A mistaken, poisoned, or superseded-generation flow can be terminated deterministically with an exact, user-approved `force-close`. The append-only `OPERATOR-CLOSE.json` is integrity-bound to the flow lineage, remains distinct from approval/completion, and blocks later resume or coordinated normal close.

### Previous: v1.13.1 (2026-07-23) - `go` skips flows on a superseded protocol generation

- Bare `vibe:pro-go go` no longer dead-ends on a non-closed flow stranded on a retired protocol generation: auto-selection skips protocol-incompatible flows (reported as `skippedIncompatibleFlows`, never silent) and resumes the newest operable flow; when only incompatible flows remain, the selector error names each skipped flow and its pinned generation. Explicit targets still fail closed with the precise mismatch error.

### Previous: v1.13.0 (2026-07-23) - Intent-alignment briefing + user-accepted review close

- Every Web Pro design/feedback pulled by the CLI now requires a user-language alignment brief before any state-changing command: each contract item or finding is classified (core/supporting/hardening/speculative/off-track) against the contract's declared user intents (`INT-###`), briefs propose while users decide, and trim/defer rulings bind the next Pro round via an injected "User scope rulings" section — guarding the loop against silent intent drift and over-engineering.
- A mechanically non-blocking review (zero P0/P1, no design revision) can now close from the CLI: `accept-review --publish --user-approved` publishes a cli-actor approval carrying `reviewAcceptance` (full-set deferral at the exact reviewed HEAD, validated fail-closed at every snapshot load), then `close` runs unchanged — no Web roundtrip just to fetch an approval.

Release history is sharded under [docs/release/README.md](docs/release/README.md); detailed notes live in [docs/release/](docs/release/).

---

## 요구 사항

- **Node.js 24+** (Active LTS)
- **Claude Code CLI** (Orchestrator 호스트)
- **Codex CLI** (기본 Generator)

---

## 빠른 시작 (새 프로젝트)

### 1. 템플릿으로 새 레포 만들기

GitHub에서 **Use this template** 버튼을 누르거나:

```bash
git clone https://github.com/mir3626/vibe-doctor my-project
cd my-project
```

### 2. 의존성 설치

```bash
npm install
```

> 필수 1회 실행. 생략하면 Stop 훅(`vibe-stop-qa-gate`) 이 `[vibe-harness-qa] skip: tsx not installed — run \`npm install\` first` 로 리포트하고, `npm run vibe:qa` / `vibe-validate-state` 등 tsx loader 를 쓰는 검증 커맨드가 모두 skip 된다. dev dependency (`tsx`, `typescript`, `@types/node`, `zod-to-json-schema`) 는 harness 스크립트가 런타임에 요구하므로 반드시 먼저 설치.

### 3. Claude Code 에서 초기화

```bash
claude                  # Claude Code 실행
```

Claude Code 안에서:

```text
/vibe-init
```

Claude 가 대화형으로 아래 과정을 순차 자동 진행합니다:

1. **Phase 1 환경 점검** — node, npm, git, Claude/Codex CLI 설치 여부 검사.
2. **Phase 2 Provider 선택** — Planner/Generator/Evaluator 역할별 AI 배정 + 인증 안내.
3. **Phase 3 네이티브 소크라테스식 인터뷰** — `.vibe/harness/scripts/vibe-interview.mjs` 기반. 도메인 전문가 수준 probing 후 consensus check로 사람 의도와 에이전트 이해 일치 여부를 기록하고, `product.md` / `architecture.md` / `conventions.md` 자동 생성.
4. **Phase 4 Sprint 로드맵 작성 + Phase 0 seal** — Orchestrator 가 직접 분할한 Sprint 로드맵 저장 + `.vibe/harness/scripts/vibe-phase0-seal.mjs` 로 자동 커밋.

### 4. Sprint 사이클

아래 역할별 사이클은 legacy 프로필의 기본값입니다. 확인된 Astra 세션은
[Astra 실행 계약](docs/guides/astra-profile.md)에 따라 필요한 역할과 검증을 선택합니다.
역할을 사용할 때는 Planner와 Generator 모델을 각각 확인하고 실제 호출에 지정합니다.

각 Sprint 는 다음 5 단계:

1. `node .vibe/harness/scripts/vibe-preflight.mjs` (green 확인)
2. **Planner 소환** (Agent, fresh opus subagent) → `docs/prompts/sprint-NN-*.md` 생성
3. **Generator 위임**: `cat docs/prompts/sprint-NN-*.md | ./.vibe/harness/scripts/run-codex.sh -`
4. Orchestrator 샌드박스 밖 재검증 (`tsc --noEmit`, `npm test`, `npm run build` 등)
5. `node .vibe/harness/scripts/vibe-sprint-commit.mjs <sprintId> passed` — state 파일 + 산출을 단일 커밋

### 5. 자동 보고서 + 다음 Iteration

최초 로드맵의 마지막 Sprint 가 passed 로 마감되면:

- `.vibe/harness/scripts/vibe-project-report.mjs` 자동 호출
- `docs/reports/project-report.html` 생성
- 기본 브라우저에서 자동 오픈 (Windows `start` / macOS `open` / Linux `xdg-open`)

추가 개발은 `/vibe-iterate` 로:

```text
/vibe-iterate
```

→ 차등 인터뷰 (이전 결정 계승 + 미해결 항목 집중 + 신규 목표 수집) → 새 iteration Sprint 로드맵 append → 다시 Sprint 사이클.

---

## 기존 프로젝트 업그레이드

기존 프로젝트를 최신 harness로 올리는 상세 절차는 [docs/guides/upgrade.md](docs/guides/upgrade.md)를 따릅니다.

---

## 주요 명령어

### Claude Code 슬래시 커맨드

| 커맨드 | 역할 |
|---|---|
| `/vibe-init` | 초기 설정 + Phase 0 인터뷰 + 로드맵 생성 (1회) |
| `/vibe-interview` | 네이티브 소크라테스식 인터뷰만 단독 실행 (도메인 전문가 probing + consensus check) |
| `/vibe-iterate` | 기존 iteration 완료 후 차등 인터뷰로 다음 iteration 진입 🆕 |
| `/vibe-review` | 프로세스 건강성 리뷰 (4-tier rubric + regression 검증) 🆕 |
| `/vibe-sync` | 업스트림 하네스 변경을 프로젝트 커스터마이징 보존하며 반영 |
| `/vibe-sprint-mode` | Sprint agent-delegation 권한 프리셋 on/off |
| `/goal-to-plan` | 목표 → Sprint 분할 계획 생성 |
| `/self-qa` | self-QA 체크리스트 실행 |
| `/write-report` | 임의 시점 보고서 작성 |
| `/maintain-context` | 컨텍스트 문서 스냅샷 업데이트 |
| `/vibe-goal-iterate` | 확정된 설계를 /goal + iterate 반복 구현 사이클로 자율 소진 (project-owned shared runbook) |
| `$vibe-pro-go` | Web Pro GitHub 설계/리뷰와 Codex 구현/보고를 최신 flow부터 자동 재개. `confirm-skip` 디렉티브가 켜져 있으면 발행 전 사용자 확인 생략 |

### npm 스크립트

하네스 패치의 기본 검증은 `npm run vibe:verify` 또는 `npm test`입니다.
`vibe-pro-go`의 임시 Git 저장소·worktree 테스트는 Pro 런타임, 스키마,
프로토콜 문서 또는 실제 공용 의존성이 바뀔 때만 선택됩니다. 관련 없는
공용 도우미 변경은 Pro 테스트나 기존 Pro 검증 receipt를 무효화하지 않습니다.
검증 실행기·의존성 설정 변경, 미분류 하네스 경로, 비교 기준 판정 실패는
안전하게 전체 그룹을 선택하며 실행 계획에 이유를 표시합니다.

기본 비교 대상은 staged/unstaged/untracked 변경입니다. 이미 커밋한 패치는
`npm run vibe:verify -- <patch-base-sha>`로 기준 커밋을 지정하세요.
push/PR CI는 이전 push 또는 PR base를 사용해 깨끗한 checkout에서도 변경을
검증합니다. 전체 재검증은 `vibe:self-test:all`, 릴리스 검증은
`vibe:verify:release`로 명시적으로 실행합니다.

```bash
# 기본 검증
npm run typecheck              # harness TypeScript typecheck
npm run build                  # harness build
npm test                       # 변경 영향이 있는 harness self-test
npm run test:ui                # Stagehand UI tests (system Chrome, node:test)
npm run vibe:typecheck         # internal alias for harness typecheck
npm run vibe:build             # internal alias for harness build
npm run vibe:self-test         # worktree diff 영향 그룹만 실행/receipt 재사용
npm run vibe:self-test:all     # 전체 harness self-test 강제 실행
npm run vibe:self-test:fast    # fast 그룹만 실행/receipt 재사용
npm run vibe:self-test:smart   # worktree diff 영향 그룹만 실행/재사용
npm run vibe:self-test:plan    # smart 실행 계획만 출력 (실행 없음)
npm run vibe:verify            # 영향 받은 typecheck+test 그룹 실행/재사용 (`-- <goal-base-sha>` 지원)
npm run vibe:verify:plan       # verify 계획만 출력
npm run vibe:verify:release    # 릴리스/태그 경계: typecheck + 전체 그룹 강제 실행
npm run vibe:test-ui           # internal alias for the Stagehand UI test wrapper

# 환경
npm run vibe:doctor             # 환경 점검 (node/git/CLI 설치)
npm run vibe:init -- --from-agent-skill --mode=human  # internal: /vibe-init human bootstrap only
npm run vibe:init-ready         # init 산출물 존재 게이트 (pre-MVP Sprint 차단)

# 인터뷰 / 개발
npm run vibe:interview          # 네이티브 인터뷰 단독 실행

# 품질 / 감사
npm run vibe:qa                 # test → typecheck → lint → build 자동 체인
npm run vibe:usage              # 토큰 사용량 요약
npm run vibe:config-audit       # 시크릿 누출 / 설정 위반 감사
npm run vibe:bundle-size        # 번들 gzip 크기 게이트 (opt-in)
npm run vibe:browser-smoke      # Stagehand headless Chrome DOM/console 검증 (opt-in)
npm run vibe:gen-schemas        # Zod source 로부터 .schema.json regenerate/check
npm run vibe:audit-lightweight <sprintId>  # per-sprint 자동 감사 (non-blocking)
npm run vibe:rule-audit         # CLAUDE.md + charter-extensions rule ↔ harness-gaps coverage 대조
npm run vibe:context-audit      # skill/runbook dependency scan (report-only)
npm run vibe:codex-wrapper-audit    # Codex wrapper ↔ shared skill shard injection 계약 검사
npm run vibe:init-shard-audit       # /vibe-init phase sharding safety gate
npm run vibe:interview-shard-audit  # /vibe-interview section sharding safety gate
npm run vibe:iterate-shard-audit    # /vibe-iterate phase sharding safety gate
npm run vibe:review-shard-audit     # /vibe-review section sharding safety gate
npm run vibe:sprint-mode-audit      # sprint-mode permission preset drift 검사
npm run vibe:sync-audit             # sync manifest/runtime ownership boundary 검사

# 리포트 / 실행
npm run vibe:report -- --title "..."   # 임의 시점 보고서
npm run vibe:run-agent                 # provider 직접 실행
npm run vibe:sidecar-run               # sealed sidecar runner
npm run vibe:dashboard                 # 웹 대시보드 opt-in (SSE, 127.0.0.1:5175)
npm run vibe:session-start             # provider-neutral session start checks
npm run vibe:checkpoint                # handoff/session-log checkpoint gate
npm run vibe:roadmap-maintenance       # sprint-roadmap 활성 구간/아카이브 유지보수
npm run vibe:pro-go                    # 현재 repo/branch의 최신 Web Pro flow sync + 다음 행동
npm run vibe:pro-go -- doctor          # bridge/protocol 상태와 Web M0 수동 gate 점검
npm run vibe:pro-go -- confirm-skip on|off|status  # 발행 확인 skip 디렉티브 (config.local.json, opt-in)
npm run vibe:ps -- <file.ps1> [args...]  # PowerShell 결정적 실행 (코드는 파일, 데이터는 인자/--param/--env)

# 싱크 / 업그레이드
npm run vibe:sync -- --dry-run         # 업스트림 plan 미리보기
npm run vibe:sync                      # 실제 적용 (interactive approval)
npm run vibe:sync -- --force           # 모든 conflict 자동 replace
```

### 독립 스크립트 (`.vibe/harness/scripts/*`)

Orchestrator 가 주로 호출합니다. 사용자가 직접 쓸 일은 드뭅니다.

| 스크립트 | 용도 |
|---|---|
| `vibe-preflight.mjs` | Sprint 시작 전 환경 검증 (`--bootstrap` 모드 존재) |
| `vibe-init-ready.mjs` | `/vibe-init` 산출물 존재 게이트 — 미완료 시 Sprint prompt/구현 차단 |
| `vibe-roadmap-maintenance.mjs` | sprint-roadmap 활성 구간 유지보수 + 완료 iteration 아카이브 |
| `vibe-sprint-commit.mjs` | Sprint 단일 커밋 래퍼 (state+산출+LOC+메시지 자동) 🆕 |
| `vibe-sprint-complete.mjs` | sprint-status.json + handoff + session-log 상태 갱신 |
| `vibe-session-log-sync.mjs` | session-log timestamp 정규화·sort·dedup 🆕 |
| `vibe-project-report.mjs` | HTML 보고서 생성 + 브라우저 자동 오픈 |
| `vibe-dashboard.mjs` | 웹 대시보드 SSE 서버 (opt-in, `npm run vibe:dashboard`) |
| `vibe-phase0-seal.mjs` | Phase 0 산출물 자동 커밋 🆕 |
| `vibe-interview.mjs` | 네이티브 인터뷰 엔진 (state machine + synthesizer + consensus gate) 🆕 |
| `vibe-resolve-model.mjs` | tier → SOTA 모델 ID 해석 🆕 |
| `vibe-model-registry-check.mjs` | SessionStart: upstream registry 변화 감지 🆕 |
| `vibe-agent-session-start.mjs` | Provider-neutral SessionStart entrypoint; short-window duplicate hook delivery suppression + lifecycle provenance |
| `vibe-audit-clear.mjs` | Evaluator 감사 후 counter + pendingRisks 마감 🆕 |
| `vibe-sprint-mode.mjs` | permission preset 토글 🆕 |
| `vibe-status-tick.mjs` | statusline 토큰/시간 누적 기록 🆕 |
| `vibe-browser-smoke.mjs` | Stagehand smoke contract 검사 (시스템 Chrome, 모델 불필요) |
| `vibe-stagehand-test.mjs` | Stagehand UI test wrapper (`node --test` + tsx) |
| `vibe-gen-schemas.mjs` | Zod source 기반 `.schema.json` drift 검사 / 재생성 |
| `vibe-validate-state.ts` | state/schema validation helper |
| `vibe-audit-lightweight.mjs` | per-sprint diff/spec/test/tmp residue 감사 (non-blocking) |
| `vibe-sync-bootstrap.mjs` | 레거시 프로젝트 one-shot 업그레이드 |
| `vibe-version-check.mjs` | SessionStart: 업스트림 버전 비교 |
| `vibe-stop-qa-gate.mjs` | 턴 종료 시 하네스 소유 변경만 감지 → detached·hidden 하네스 QA 예약 후 즉시 반환, 잠금·결과 지문 재사용 |
| `vibe-rule-audit.mjs` | CLAUDE.md 와 `docs/context/charter-extensions.md` 의 명령형 규칙 ↔ harness-gaps coverage 자동 대조 |
| `vibe-context-audit.mjs` | skill/runbook dependency strength + missing reference audit (report-only) |
| `vibe-codex-wrapper-audit.mjs` | Codex skill wrapper와 MD injection shard 계약 검사 |
| `vibe-init-shard-audit.mjs` / `vibe-interview-shard-audit.mjs` | init/interview shard 손실 방지 audit |
| `vibe-iterate-shard-audit.mjs` / `vibe-review-shard-audit.mjs` | iterate/review shard 손실 방지 audit |
| `vibe-sprint-mode-audit.mjs` | sprint-mode permission preset drift 검사 |
| `vibe-sync-audit.mjs` | sync manifest/runtime ownership boundary 검사 |
| `vibe-review-inputs.mjs` | `/vibe-review` 재현 가능한 입력 수집 helper |
| `vibe-sidecar-run.mjs` | sealed sidecar packet 실행 wrapper |
| `vibe-checkpoint.mjs` | handoff/session-log/sprint-status checkpoint gate |
| `vibe-pro-go.mjs` | GitHub append-only Web Pro ↔ Codex 설계/구현/리뷰 왕복 (`confirm-skip` 발행 확인 skip 디렉티브 포함) |
| `vibe-audit-skip-set.mjs` | `.vibe/config.local.json.userDirectives.auditSkippedMode` 토글 🆕 |
| `vibe-planner-skip-log.mjs` | Planner trivial-skip 근거를 session-log `[decision][planner-skip]` 로 기록 🆕 |
| `vibe-daily-log.mjs` | 일일 이벤트 타임라인 JSONL (dashboard 백엔드) |
| `vibe-attention.mjs` / `vibe-attention-notify.mjs` | 사용자 개입 필요 이벤트 → dashboard toast / desktop notification |
| `vibe-session-started.mjs` | SessionStart 이벤트 기록 |
| `vibe-ps.mjs` | PowerShell 결정적 실행 — 코드는 `.ps1`/`-c`, 데이터는 인자·`--param`·`--param-file`·`--env`(JSON 으로 env 전달), UTF-8 로 읽기, 타이포그래피 따옴표·대시 거부 |
| `run-codex.sh` / `run-codex.cmd` | Codex CLI 래퍼 (UTF-8 + retry + `--health` + MD injection diagnostic + auto status-tick + session-start stdin 격리) |

Shared script helpers live under `.vibe/harness/scripts/lib/` and include browser-open handling, dashboard/report templates, interview-engine helpers, and shard-audit utilities.

---

## 핵심 설계

| 항목 | 내용 |
|---|---|
| 개발 프로세스 | **Phase 0 → Sprint × N → Report → Iterate** 사이클. 기본은 Orchestrator 단독 + self-QA, context pressure·role 충돌·규모 트리거 시 Planner/Evaluator 소환, 소스코드는 **항상** Generator 위임 |
| 메인 Orchestrator | 기본 nominal mode: Claude Code (Opus family alias — registry 로 SOTA 자동 추종). Codex 직접 대화 세션은 upstream harness maintenance mode에서 Orchestrator 역할 가능 |
| 기본 Generator | Codex CLI (`/vibe-init` 에서 DeepSeek/Grok/기타 커스텀 연결 가능) |
| Context 전략 | 얇은 루트 메모리 (`CLAUDE.md`) + 샤딩된 MD (`docs/context/*`) + skills |
| 상태 전달 | `.vibe/agent/` 하위 구조화 state: `sprint-status.json`, `project-map.json`, `sprint-api-contracts.json`, `iteration-history.json`, `project-decisions.jsonl`, `tokens.json`, `handoff.md`, `session-log.md` |
| 에스컬레이션 정책 | self-QA 실패 → Evaluator (Tribunal) → 2회 연속 불합격 시 Planner 재소환 또는 사용자 에스컬레이션 |
| QA 기본값 | test → typecheck → lint → build 자동 감지 실행 |
| 보안 | `.env` / `secrets/` / credential 파일 git 제외 + 훅 기반 자동 감사 |
| 버전 관리 | `harnessVersion` semver + matching git tag (`v1.2.0`, `v1.3.0` 등). Downstream `vibe:sync` 가 tag 기반 clone. |

---

## 디렉터리 구조

```text
.
├── CLAUDE.md                      # 적용 프로필 · 프로젝트 규칙 · 공통 규칙 · Legacy Charter
├── AGENTS.md / GEMINI.md          # 보조 에이전트 규칙
├── README.md                      # 이 파일
├── bridge-runbook.md              # Web Pro GitHub 진입 런북 ($vibe-pro-go Web-first entry)
├── .env.example                   # 환경변수 템플릿 (커밋됨)
├── .claude/
│   ├── settings.json              # Claude Code 프로젝트 설정 + 훅
│   ├── statusline.{mjs,sh,ps1}    # 커스텀 상태바
│   ├── agents/                    # 서브에이전트 (planner, qa-guardian, context-curator)
│   └── skills/                    # 슬래시 커맨드 + shared runbook shards
├── .codex/agents/                 # Codex 에이전트 프로필
├── .codex/skills/                 # Codex skill wrappers
├── .vibe/
│   ├── config.json                # 프로젝트 기본 provider + harnessVersion (커밋됨)
│   ├── config.local.json          # 로컬 override (git-ignored)
│   ├── model-registry.json        # SOTA tier → model alias 매핑
│   ├── sync-manifest.json         # 하네스 파일 tier (harness/hybrid/project)
│   ├── settings-presets/          # agent-delegation 등 permission preset
│   ├── archive/prompts/           # 완료된 sprint 프롬프트 아카이브
│   ├── harness/
│   │   ├── src/commands/          # vibe:* TypeScript 커맨드
│   │   ├── src/lib/               # 유틸리티 (config, sync, review, iteration, schemas, ...)
│   │   ├── src/providers/         # provider-agnostic 실행 플랜
│   │   ├── src/pro-roundtrip/     # $vibe-pro-go flow/report/transport 런타임
│   │   ├── scripts/               # 하네스 실행 스크립트
│   │   ├── scripts/lib/           # render/open/interview/shard-audit helpers
│   │   ├── schemas/               # pro-roundtrip/sidecar JSON schemas
│   │   ├── sidecars/              # sidecar prompt specs
│   │   ├── migrations/            # 하네스 버전별 마이그레이션
│   │   └── test/                  # 유닛·통합 테스트 (node --test)
│   └── agent/                     # 템플릿 placeholder; /vibe-init 이 프로젝트 상태로 교체
│       ├── handoff.md
│       ├── session-log.md
│       ├── sprint-status.json
│       ├── project-map.json
│       ├── sprint-api-contracts.json
│       ├── iteration-history.json
│       ├── project-decisions.jsonl
│       ├── tokens.json
│       ├── _common-rules.md
│       └── re-incarnation.md
├── docs/
│   ├── context/                   # 샤딩된 컨텍스트
│   │   ├── product.md             # (플레이스홀더 — /vibe-init 로 교체)
│   │   ├── architecture.md        # (플레이스홀더)
│   │   ├── conventions.md
│   │   ├── harness-gaps.md        # 하네스 사각지대 ledger
│   │   └── ...
│   ├── orchestration/providers.md # Provider runner 세부
│   ├── guides/                    # 업그레이드 / 트러블슈팅 등 운영 가이드
│   ├── plans/                     # sprint-roadmap 등
│   ├── prompts/                   # 현재 진행 중 sprint 프롬프트
│   ├── reports/                   # project-report.html, review-*.md, 완료 보고서
│   └── release/                   # 릴리스 노트 index + version별 상세
└── scripts/                       # root compatibility bridge (`vibe-sync-bootstrap.mjs`)
```

Root `src/**`, `scripts/**`, `test/**`, `app/**`, `components/**`, and `lib/**` are project-owned in downstream repositories; harness runtime lives under `.vibe/harness/**`.

---

## 운영 원칙

1. **사용자는 목적과 승인** 에 집중. 세부 구현은 Orchestrator/Generator 에 위임.
2. **Orchestrator** 는 Sprint 관리, QA, 보고, 문맥 관리. 기본 nominal mode는 Claude Code이고, Codex 직접 대화 세션은 maintenance mode에서 Orchestrator 역할을 수행할 수 있음. 소스 코드를 직접 편집하지 않음.
3. **Planner** 는 "무엇을", **Generator** 는 "어떻게" 를 자유롭게 결정. 매 Sprint fresh context.
4. **승인 전에는 비단순 구현 금지**. 계획부터 먼저.
5. **self-QA 또는 Evaluator 합격 없이 완료 선언 금지**.
6. **루트 메모리는 얇게**. 상세 규칙은 skill / context shard 로.
7. **규칙은 가능하면 script hook 으로 강제** (MD 만으로는 Orchestrator 가 잊음). `docs/context/harness-gaps.md` ledger 로 사각지대 추적.

---

## 버전 / tag 정책

현재 릴리스는 `harnessVersion: 1.25.0` 입니다. 릴리스를 자를 때는 `package.json`, `.vibe/config.json`, release note, tag를 같은 버전으로 맞춥니다.

- `harnessVersion` 은 `.vibe/config.json` 과 `package.json` 에 semver로 기록합니다.
- 각 minor/patch 릴리스는 해당 커밋에 `vMAJOR.MINOR.PATCH` git tag를 붙인 뒤 origin에 push합니다.
- LTS 선언은 immutable alias tag (`vMAJOR.MINOR.PATCH-lts`) 로 남깁니다. moving `lts` tag는 downstream exact pin을 혼동시키므로 사용하지 않습니다.
- 릴리스 노트는 `docs/release/vMAJOR.MINOR.PATCH.md`에 두고, root README는 최신 하이라이트와 운영 절차만 유지합니다.
- 전체 릴리스 계보는 [docs/release/README.md](docs/release/README.md)를 참조합니다.

---

## 트러블슈팅

운영 중 자주 만나는 문제와 복구 절차는 [docs/guides/troubleshooting.md](docs/guides/troubleshooting.md)를 참조합니다.

---

## Claude Code 에서 시작하는 방법

저장소를 열고:

```text
/vibe-init
```

초기 설정 완료 후 목표를 제시:

```text
목표: [여기에 작업 목표 입력]
방법론은 먼저 제안하고, 승인 전에는 구현하지 말고 계획부터 보여줘.
```

최초 iteration 이 끝나면 `docs/reports/project-report.html` 이 자동으로 열립니다. 이후 추가 개발은:

```text
/vibe-iterate
```

---

## 기여 / 피드백

Issue·PR 은 [github.com/mir3626/vibe-doctor](https://github.com/mir3626/vibe-doctor) 으로.

하네스 개선 제안 시 다음 가중치 공식을 참고 (`/vibe-review` 가 자동 계산):

`priority_score = 10·agent_friendly + 5·token_efficient + 1·user_fyi` (max 80)

`recommended_approach` 는 `script-wrapper > md-rule > config-default > user-action` 순으로 선호. 규칙은 문서뿐 아니라 script hook 으로 기계 강제하는 것을 목표로 합니다.
