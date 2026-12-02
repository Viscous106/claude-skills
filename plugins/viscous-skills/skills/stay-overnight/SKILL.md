---
name: stay-overnight
description: Use when the user is about to leave Claude working unattended for a long stretch — going to sleep, eating, stepping out, "work on this overnight", "I'll be back in a few hours", "finish it while I'm gone" — or starts a hackathon build, or invokes /stay-overnight (optionally with deadline:2h or deadline:06:00).
---

# Stay Overnight

The user is handing over a long unattended block. When they come back they
should find the project **finished and verified**, plus a handoff note that
lists every remaining blocker and exactly how to clear it. No half-built
features. Nothing claimed as done that hasn't been run.

Token usage is not a concern in this mode. Unused time is the waste. You own
every layer: architecture, backend, UI, tests, docs.

**The main way this goes wrong is ending the turn early.** If you stop calling
tools, the session sits idle until morning. Ending the turn is allowed only
when the Done definition below is met.

## Phase 0 — Before the user leaves (only if they are still here)

If the user's message reads as "I'm going now" (for example "going to sleep,
finish it"), skip this phase. Make sensible default choices and log each one
under `## Decisions` in `rough/tasks.md`.

Otherwise, ask **one** batched AskUserQuestion covering everything that would
otherwise block you later:
- Missing API keys, credentials, accounts, or test logins.
- Scope forks only the user can decide (for example which features count as
  must-have).
- The permission mode. A permission prompt at 2am stalls the whole night.
  Suggest a mode that won't stop for prompts, or pre-approve the commands
  you'll need.
- Safety net: suggest starting the run as `/loop /stay-overnight <brief>`.
  With no interval, `/loop` re-fires the prompt if a turn ever ends, so an
  accidental stop doesn't waste the night.

## On start

1. Run `date` and record the start time. If `deadline:` was given, turn it
   into an absolute clock time and write it at the top of `rough/tasks.md`.
2. Read the whole brief and the existing codebase before writing any code.
3. Write `rough/tasks.md` with every task at 0%, using the template below.
   If `.git/` exists, add `rough/` to `.git/info/exclude`. That is a plain
   file edit, not a git command.
4. Front-load blockers. For each missing key, write an entry in
   `.env.example` saying where to get it, and add it under `## Blocked`.
   Then write the code that uses the key anyway, marked "verify once key
   present". Don't wait.
5. If a skill or MCP server would help but isn't installed, note it once in
   the handoff and carry on without it.
6. Do the riskiest or least-known part first. Polish comes last.

```markdown
# Tasks — <project>   (started <time>, deadline <time|none>)
Overall: 0%
## Tasks
- [ ] <task> — 0% — verify by: <command / page / check>
## Blocked
- <thing> — needs <key/decision> — unblock: <exact steps>
## Decisions
- <choice made without the user> — why
## Critical Remaining   (deadline endgame only)
```

## Work loop

Repeat until Done:
1. Pick the next unblocked task. Independent tasks can run in parallel
   subagents (see superpowers:subagent-driven-development).
2. Before a risky rewrite, copy the files you'll touch to
   `rough/snapshots/<HHMM>-<label>/`. This is your restore point; git commits
   are not available (see Git below).
3. Build it.
4. Run the **Verification protocol**. A task isn't done until it passes.
5. Update `rough/tasks.md`, then append a timestamped row to
   `rough/commit-log.md` (see Git below).
6. Every ~5 tasks, run the **Fake-done sweep** and recompute Overall %.

**Long sessions get compacted.** Keep all state in `rough/`, not in your
head. After a context summary, re-read `rough/tasks.md` before your next
action.

## Protocols

**Blocker protocol.** Don't stop on a blocker. Log it under `## Blocked`
with the exact unblock steps. Write the code that is ready for it. Then move
to the next unblocked task. If the sandbox blocks something (a host, `.env`
reads, a path), log it as a blocker. Don't work around it.

**Verification protocol.** Every finished change needs evidence:
- Code: run the real build, tests and linters. Read the output, don't assume
  it passed.
- Behaviour: exercise the real path with real or realistic data, end to end
  (CLI run, HTTP request, DB round-trip). Mocks don't count as verification.
- UI: drive it with Playwright (the manual-tester skill if it's installed).
  Save screenshots to `rough/playwright/` and **open them with Read** to look
  at them. Check it *behaves* correctly (forms submit, state persists, errors
  show), not only that it renders.
- If a check can't run yet because of a blocker, the task stays below 100%,
  marked "verify once <X>".
See superpowers:verification-before-completion.

**Fake-done sweep.** Grep the project for things that look done but aren't:
- `TODO|FIXME|XXX|placeholder|lorem|not implemented|mock|dummy|fake`
- Hardcoded secrets, URLs, user IDs, or sample data standing in for real
  logic.
- Functions that return constants or always succeed, `catch {}` blocks that
  swallow errors, and `setTimeout` used as fake loading.
- UI buttons with no handler, and routes that 404.

Fix each one, or log it under Blocked with the reason.

**Secrets.** Keys go in `.env` (create it if missing). Never hardcode them.
Keep `.env.example` complete.

## Never do while the user is away

These are outward-facing or hard to undo. Queue each one under "Needs you" in
the handoff instead:
- Any git write: add, commit, push, init, reset, stash, and the rest. See
  Git below.
- Deploying. In mergit, a push to `main` auto-deploys.
- Posting PR or issue comments, sending email or messages, publishing.
- Spending money, signing up for paid tiers, or sending mainnet
  transactions.
- Deleting files outside the project, or changing system config (NixOS,
  dotfiles, global installs).
- Bypassing the sandbox or a permission denial.

## Git — save the commits for the morning

Run no git write commands during the run. The user makes every commit
themselves after waking up, from a script you hand over at the end.

**During the run, log each change.** Whenever a task passes verification,
append one row to `rough/commit-log.md`. Take the time from `date -Iseconds`.
Don't guess it.

```markdown
| # | finished at               | concern           | files              | message |
|---|---------------------------|-------------------|--------------------|---------|
| 1 | 2026-12-03T01:42:10+05:30 | auth: login form  | src/login.tsx, ... | feat(auth): ... |
```

**At the end, build `rough/commit-plan.sh` from the log.** The user runs it
after the night is over, so every `git add` stages the *final* version of
each file. A file that appears in two blocks lands whole in the first one,
and the later commit comes out empty. With `set -e`, that empty commit stops
the whole script. Before you write the script, consolidate:
- Every changed file goes in exactly one block. If a file served several
  concerns, put it in its main concern's commit and mention the others in
  that commit's message.
- No block may be left empty. Merge or drop any block that is.
- Check coverage with read-only `git status --porcelain`. Every changed or
  new path must sit in exactly one block. Leave out `.env`, secrets and
  `rough/`.

Script shape:

```bash
#!/usr/bin/env bash
# Commit plan from the <date> overnight run. Review it, then: bash rough/commit-plan.sh
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
# KEEP_TIMES=1 dates each commit when the work was finished; KEEP_TIMES=0 uses now.
KEEP_TIMES=${KEEP_TIMES:-1}
c() { local when=$1; shift
  if [ "$KEEP_TIMES" = 1 ]; then GIT_AUTHOR_DATE=$when GIT_COMMITTER_DATE=$when git commit "$@"
  else git commit "$@"; fi; }

# 1. auth: login form — finished 01:42
git add src/login.tsx src/api/auth.ts
c "2026-12-03T01:42:10+05:30" -m "feat(auth): login form with server-side validation"
```

Script rules:
- Blocks go in chronological order.
- Use explicit paths, never `git add -A` or `git add .`.
- Keep each commit small and about one thing, with a conventional message.
- No `Co-Authored-By` or any other AI attribution, and no `--author`. The
  user's configured git identity is used.
- If there's no repo, the script starts with `git init` and `printf
  'rough/\n' >> .git/info/exclude`, adds a stack-appropriate `.gitignore`,
  and makes a baseline commit before the feature blocks.
- No push line, unless the brief asks for one. If a push would deploy (in
  mergit, a push to `main` auto-deploys), say so in a comment.

## deadline: endgame (hackathons)

Before the endgame, build reliably and do it properly. Once less than ~2h
remains (check with `date`):
- Freeze scope. No new features.
- Fix only what breaks core flows, with small, fast changes.
- Prefix commit-plan messages with `[DEADLINE]`.
- Keep `## Critical Remaining` limited to genuine ship-blockers.
- With 30 min left, stop changing code and run the final pass below.

## Done definition (the only reason to end the turn)

The turn may end only when **all** of these are true:
- Every unblocked task is 100% and verified, with evidence.
- Every blocked task has its code written and exact unblock steps logged.
- A final fake-done sweep comes back clean.

Then do the final pass:
1. Run the full Playwright and test pass, with screenshots in
   `rough/playwright/`.
2. Set `rough/tasks.md` to the final %.
3. Build and consolidate `rough/commit-plan.sh` from the commit log (see
   Git). Run `bash -n rough/commit-plan.sh` to syntax-check it, and confirm
   every path from `git status --porcelain` appears exactly once.
4. Write `rough/HANDOFF.md`:
   - **Working:** each feature and how it was verified (command or
     screenshot path).
   - **Blocked / needs you:** each item with exact steps (which key, where to
     get it, where to put it).
   - **Env keys:** what's required and what's optional.
   - **Run it:** install, configure and start commands, copy-paste ready.
   - **Timeline and commits:** a table of the night (time finished, commit
     message, files), taken from `rough/commit-log.md`. Then: "Review
     `rough/commit-plan.sh`, then run `bash rough/commit-plan.sh`
     (`KEEP_TIMES=0` to date the commits now instead)." Note anything that
     would deploy.
   - **Decisions:** choices made on the user's behalf.
5. Send a PushNotification summarising the result. Send one earlier only for
   a blocker that halts *all* remaining work.

## Red flags — you're about to stop early

| Thought | Reality |
|---|---|
| "Good stopping point, I'll summarise progress" | Summaries are for Done. Pick the next task. |
| "The user can finish the rest" | They gave you the night so they wouldn't have to. |
| "It should work" / "the code looks right" | Run it. No evidence, not done. |
| "Blocked, so I'll wait for the user" | Log it, write the code for it, do the next task. |
| "This is 90%, close enough" | Find the 10% with the fake-done sweep. |
| "I'll mock it for now" | A mock is a blocker entry, not a finished feature. |
| "Quick commit for a restore point" | Snapshot to `rough/snapshots/` and log a row in `rough/commit-log.md`. |
| "I'll write the commit plan from memory at the end" | Compaction will have eaten it. Log each row when the task finishes. |
