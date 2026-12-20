# Mirai Gikai Map: Codex project instructions

## Codex model routing

These rules apply to Codex only. Preserve CLAUDE.md and .claude/agents; their model names and Checker write exceptions do not apply to Codex.

The main Strategist uses the global defaults in `~/.codex/config.toml`. Use the shared `builder`, `checker` and `auditor` agents from `~/.codex/agents/` with their current global model and reasoning settings. Keep models, reasoning settings and role definitions in the global configuration so updates apply here automatically. An explicit user override takes precedence.

Main Strategist: planning, source conflicts, ambiguous intent, domain judgments, scope and approval gates stay here.
Builder: execute a settled, user-authorized plan or named audit repairs.
Checker: read-only. Exact mechanical evidence only; return NEEDS JUDGMENT for meaning, intent, source support, privacy, or visual decisions.
Auditor: read-only, fresh context. Independent final judgment; never audit its own implementation.

Consult the current global settings and verify model availability before spawning; stop instead of silently substituting. Leave model and reasoning overrides unset unless explicitly requested by the user; verify any requested override against the available model catalog. No nested delegation. Keep tiny tasks in the main thread.

For substantive authorized implementation, use the shared agents when useful: Strategist freezes scope, source authority, baseline and acceptance criteria; Checker gathers bounded evidence; Builder preserves affected files and implements; Checker checks stable results; fresh Auditor compares every criterion and Changes from Plan; Strategist presents acceptance evidence. Pass original sources, baseline, plan, artifacts and limitations to the Auditor without inherited Builder conversation (fork_turns="none" where supported). Approved fixes require another Builder pass and fresh audit.

Only the Builder writes authorized backups, scratch outputs, reports, logs or project files. Checker and Auditor return findings in their responses: no installs, builds, renders, preparation scripts, backups or log edits that write files. The parent or authorized Builder generates disposable evidence. Check actual inherited child permissions before delegation; stop if read-only boundaries cannot be maintained.

Shared writes, builds and dependent audits stay sequential. Parallelize only independent bounded reads against stable inputs; at most three subagents. Preserve all dirty/untracked work and synced content. Use rtk for shell commands and apply_patch for edits. Missing runtime, native rendering, source, database, CI or deployed evidence must remain explicit; a test exit does not prove those states. No global-setting changes, external messages, publication, commits or pushes without explicit authorization for that action. This routing setup alone authorizes no substantive project work.

## Project safeguards

Read CLAUDE.md, PLAN.md, the approved implementation plan and _handoff.md before substantive work. Its core project rules remain binding; Claude model routing and Checker write exceptions do not apply to Codex.
All coverage math belongs in src/lib/metrics.ts. Municipality codes remain strings. Never hand-edit data/municipalities.csv or public/geo/*: change the generator and regenerate only within authorized scope, after non-overwriting backups.
No discovery candidate becomes a data/sites.yaml entry without explicit human confirmation. Duplicate identity, assembly ownership, counts_for_coverage, neutrality and missing metadata are Strategist/human judgments. Do not infer unverifiable registry facts.
Preserve the unofficial disclaimer, Japanese public UI and existing code/documentation language rules. data/raw/* stays local-only and read-only except authorized backups.
healthcheck/discover can overwrite committed data; GITHUB_ACTIONS=true can create external issues. Run only an explicitly authorized side-effect-reviewed command with disposable scratch outputs; Checker/Auditor never run commands that write. No commits or pushes without explicit authorization; main pushes deploy production.
Builder provides pnpm validate/test and relevant gates as separate evidence, while Auditor independently checks scope, sources, metrics, generated data and rendered UI where required. Do not treat local checks as deployment proof.
