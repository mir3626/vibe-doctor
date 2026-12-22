---
name: vibe-iterate
description: Start the next project iteration after the initial Sprint roadmap is complete.
---

# vibe-iterate

For a verified active Astra-profile model (GPT-6 Astra, Claude Opus 5.5 or later, or a registry successor marked `harnessProfile: astra`), first read `.vibe/agent/astra-rules.md`.
Use that workflow for this skill: act on settled requirements, keep a durable
queue/design/handoff, and select relevant checks. The legacy role, interview,
per-item goal, creative, report-opening and repeated-QA ceremonies below do not
apply. Consult the remaining shards only for concrete state/command contracts;
preserve init, exact executionBinding and approval boundaries. Lower/unknown
models follow the full runbook below. Re-evaluate eligibility for each child.

Use this skill after the first Sprint roadmap is complete and the user wants to
continue the project into another iteration. The goal is to inherit prior
context through durable files while keeping each Planner call fresh-context.

## Purpose

`/vibe-iterate` creates the next iteration from the latest handoff,
`project-report.html`, and `iteration-history.json`. It carries forward open
work, accepted decisions, and new user goals without replaying old context into
Planner.

## Required Shared Policy

Read `docs/context/workflow-integrity.md` before Phase 0. Every Sprint prompt,
completion report, and final iteration report must preserve its Workflow
Continuity block and cumulative journey evidence. Phase 4's release, tag,
migration and compatibility boundaries are in `docs/guides/verification-reuse.md`.

## Phase Shards

Follow these shards in order. The main file is intentionally an index plus the
context isolation guarantee so Codex wrapper injection can load the full
iteration workflow transitively.

<!-- BEGIN:VIBE-ITERATE:PHASE-SHARDS -->
- `.claude/skills/vibe-iterate/phases/phase-0-load-state.md`
- `.claude/skills/vibe-iterate/phases/phase-1-differential-interview.md`
- `.claude/skills/vibe-iterate/phases/phase-2-roadmap-history.md`
- `.claude/skills/vibe-iterate/phases/phase-4-sprints-report.md`
<!-- END:VIBE-ITERATE:PHASE-SHARDS -->

## Context Isolation Guarantee

Planner remains fresh-context per Sprint. Iteration state crosses boundaries
only through `.vibe/agent/iteration-history.json`,
`docs/reports/project-report.html`, the active `docs/plans/sprint-roadmap.md`,
archived roadmap slices under `docs/plans/archive/roadmaps/`, and short
Orchestrator-authored prior-sprint summaries.
