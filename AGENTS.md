# MANDATORY FIRST STEP (all AI clients)
Before any plan, build, status claim or change, read from repo oookkkaaayyy/hbnf-site the BOOT block of PROJECT_MEMORY/START_HERE.md, then only the context pack for your lane (`lr` for Local Roots, `du` for Dyed & Unattached): `node scripts/ctx.mjs show <lane>` in an hbnf-site clone, or file PROJECT_MEMORY/context/<lane>.md on branch `context-packs`. Search with `node scripts/ctx.mjs find "<terms>"` before calling anything missing or not done, then check the live systems. Never rebuild anything LEDGER marks done. Before ending a session, update LEDGER.md, SESSION_LOG.md and continue/<lane>.md there (DECISIONS.md only for Andrew's decisions). This repo is public: never put secrets or business-private details here.

# Local Roots Events — Agent Instructions

## Scope
This repository contains the Local Roots website and event system.

For event work, the authoritative requirements are:
- `docs/PRODUCT_SPEC.md`
- `docs/DATA_CONTRACT.md`
- `docs/SOURCE_RULES.md`
- `docs/ACCEPTANCE_TESTS.md`
- `docs/PHASE_1_AUDIT.md`

## Hard rules
- Never scrape PDGA or UDisc.
- Do not build unapproved automated Disc Golf Scene extraction.
- Do not commit secrets.
- Do not bind fields by spreadsheet column position.
- Do not publish unvalidated source candidates.
- Manual overrides outrank automated source updates while active.
- A scheduled job running is not evidence that data is healthy.
- A zero-record parse after a nonzero baseline is an anomaly.
- Preserve last known-good public data on source failure.
- Write/adjust tests whenever behavior changes.
- Do not change requirements silently; update the applicable docs when a deliberate product decision changes them.

## Work style
- One bounded milestone at a time.
- Avoid unrelated refactors.
- Run tests before completion.
- Report commands and test results.

## Anti-spin execution discipline

These rules apply to substantial implementation, debugging, deployment, and repair work:

- Define the shortest valid path to the requested terminal outcome before execution. Optimize for completed user-visible output, not number of checks performed.
- A failed step may create only the smallest evidence-backed blocker needed to explain that failure. Fix that blocker and resume from the failed step; do not reopen completed prerequisites.
- Once a prerequisite is proven and no state-changing event invalidates it, mark it closed. Do not re-verify it for reassurance.
- Never use paid/limited remote execution as source archaeology or trial-and-error. Reconcile inputs/dependencies locally or with read-only evidence first, then spend at most one authorized execution attempt.
- Do not retry the same mechanism after a failure unless new evidence changes the expected outcome.
- After two consecutive process/tooling blockers that produce no new product evidence, stop the lane and simplify the workflow before a third attempt.
- Do not create new governance documents, handoffs, registries, or abstractions during an active execution lane unless they are strictly required to preserve a decisive result or prevent data loss.
- Prefer one canonical checkout/workspace. Temporary copies must not rely on implicit relative paths; all external inputs must be explicit and verified before live execution.
- Do not make the user a command/output relay. Ask for at most one genuinely user-only action at a time.
- Progress is measured by completed deliverables, live evidence, or closed acceptance criteria—not by preparation activity.

## Delegation and usage budget gate

- Default delegation, parallel workers, background runs, and retries are zero. “Proceed,” “get it done,” or broad task authorization does not grant a usage budget.
- Before any explicitly authorized delegation, require an exact task-scoped budget and call `assessUsageBudget` from `scripts/classify-delivery-recovery.mjs`. It must pass for the planned and already-consumed usage before dispatch.
- The permitted profile is Luna Light at low effort, at most one worker, at most 10 tool/API calls, at most 10 minutes, at most one retry, and no nested delegation. Missing limits, unavailable budget readback, or a denial means do not dispatch.
- Stop at the first exhausted limit. Continuing requires fresh, task-specific owner authorization with a new bounded budget. The helper is caller-enforced; it does not intercept Codex platform calls, so never claim platform-level enforcement.

## Engineering and release process (mandatory, read on demand)
Before writing code that will be merged, and before any release, read `docs/AGENT_RELEASE_PROCESS.md` in full and follow it. It holds, verbatim and unchanged: the single-capsule execution model, the standard-engineering execution contract, live release completion evidence, live-build capture and current-pointer standard, and the automatic CI boundary. It moved out of this file on 2026-12-15 so that questions, reviews and status checks do not load 13k characters of release procedure.
