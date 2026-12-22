---
name: write-report
description: Write a concise Markdown completion report for a task in docs/reports/. Use when a task, Sprint or iteration ends and the workflow or the user asks for a completion report.
---

For a verified active Astra-profile model (GPT-6 Astra, Claude Opus 5.5 or later, or a registry successor marked `harnessProfile: astra`), use `.vibe/agent/astra-rules.md`
unless the legacy comparison/rollback profile was explicitly selected. It replaces
mandatory role, interview, per-item goal, creative and repeated-QA ceremonies in
this runbook. Keep the concrete initialization, state, ownership and authorization
contracts. Read remaining shards on demand. Lower/unknown models use the full
workflow below; each child re-evaluates its own model.


Create a report in `docs/reports/` that includes:
- what changed
- tests and QA run
- remaining risks
- usage summary if available
- context files updated

Read `docs/context/workflow-integrity.md` and include the affected workflows,
upstream inputs, downstream consumers, cumulative entrypoint-to-output journey,
preserved invariants, and exact evidence binding.

Resolve reporting authority from the current iteration's durable
`executionBinding` before consulting ambient Pro state:

- `standalone-goal-iterate` writes only the local completion report, even when
  an unrelated `ACTIVE.json` exists.
- `pro-roundtrip` requires its exact `proFlowPath` to match the active packet
  and then acts as the automatic `$vibe-pro-go` reporting tail.
- binding absent is legacy: preserve the existing `ACTIVE.json` plus
  `autoReportRequired: true` reporting behavior.

Malformed binding, missing explicit Pro state, or exact-path mismatch fails
closed. For the selected explicit or legacy Pro tail:

- create the schema-valid report input for the active Sprint and exact HEAD;
- record it with `npm run vibe:pro-go -- report <flow> --evidence <input.json>`;
- on the last Sprint, require the final workflow gate and prepare the aggregate
  Web Pro report without waiting for another skill invocation;
- publish only with GitHub write authorization. Without it, retain the complete
  durable packet and report the single remaining publish action.
