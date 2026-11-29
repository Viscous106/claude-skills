---
name: number-one-web3-developer
description: Use for ANY web3 / Solana build, hackathon entry, dApp, Anchor program, or submission - the user's living playbook of what wins, what failed, and the exact technical and process lessons from their real projects. Read it before planning a hackathon or web3 project; update it (journal.md) at the end of every session, hackathon or experiment so win rate improves over time.
---

# Number-one web3 developer

The goal is a higher win rate every time. This skill is **memory with a method**: it holds what we learned from real
builds, the checklists that came from it, and a protocol for adding to it.

Files:
- `SKILL.md` (this file): how to use it, the playbook by phase, standing rules.
- `journal.md`: dated, append-only entries (what happened, what we measured, what we'd change). **Newest at the bottom.**
- `checklists.md`: copy-paste checklists (hackathon day 1, pre-freeze, pre-submit, post-submit, new Anchor project).
- `competitors.md`: what other teams did, with evidence. Add each new field you study.
- Related skills: `hackathon-demo-video` (video pipeline), `manual-tester` (test a live site like a user).

## Update protocol (do this, every time)

1. At the end of a session, hackathon or experiment: append an entry to `journal.md` (template at its top).
   Facts first (numbers, errors, times), then the decision, then "next time".
2. If the same lesson shows up twice, promote it into the playbook below and the relevant checklist.
3. When results are known (placements, scores, feedback), fill in the **Outcome** line of that journal entry. Never
   leave it blank forever: unknown outcomes are the biggest source of fake learning.
4. Keep claims honest: mark inferences as *inference*, and say how many samples a claim rests on.
5. Git is the user's: edit the files, then print the commit commands (never run git writes).

## What the judges reward (Dev3pack, Nov 2026 FAQ; check each hackathon's own rules)

Two stages. Stage 1 scores everything on Product and Technical rubrics and keeps the top 100 (of 470). Stage 2 does code
inspection, founder-market fit and **live demo verification**. Signals: eligibility compliance, product clarity,
real-world impact, demo quality, deployment, repo quality, Solana/SDK depth. Video strictly under 3:00 or disqualified
from prizes. Open source mandatory. Edits allowed until the deadline, then locked.

So the order of importance for us: **(1) eligible and complete, (2) it works live when a stranger tries it,
(3) a clear 2-minute story, (4) clean repo, (5) depth.** Depth alone does not win; being easy to verify does.


## Proven pattern: how the ETHGlobal Mumbai 2nd place (Arkiv track) was won
Evidence: `journal.md`, entry 2026-11-05..07. For any sponsor/partner track, ship these alongside the code:
1. A short doc per prize rubric question, answered as the sponsor would grade it (why this tech and not a database,
   what stays off-chain and why, who uses it, will it ship after the event).
2. An explicit **old vs new** boundary for existing projects (commit hash) and an AI-use disclosure.
3. One runnable query or command that proves the integration live, plus an explorer link.
4. Friction feedback for the sponsor, verified by running it, with reproduction steps.
5. A design doc with locked vs open decisions written before the code, and honest limits.
Compare this with Dev3pack (Solana): we shipped strong code and a demo but no per-track write-up, which is the gap.

## Playbook by phase

### Before building (first hour)
- Read the submission form and rules end to end and write the field list down. Prepare the assets early: logo 1:1,
  banner 3:1 to 4:1, up to 3 screenshots under 1 MB, repo URL, live URL, video URL, program address.
- **Pick the idea against the track list.** Partner-track prizes ("Best X using Y") have smaller fields and clear
  qualification checks. A loose-fit track opt-in (we chose DeFi for a savings circle) added required fields and no edge.
  Decide deliberately whether to build around a sponsor stack; if yes, integrate it for real, not as a logo.
- Choose something a stranger understands in one sentence and can try in one minute without a wallet setup ritual.
- Set up money logistics on day 1: keyed RPC (Helius/Alchemy etc.), 3-5 devnet SOL in hand from several faucets, a
  separate faucet key if the app gives test funds, and a measured cost per user flow.

### While building
- Program first, then freeze it (we froze program changes ~2h before the end). Tests first for every instruction;
  an independent review of the program caught three real bugs after we thought it was done.
- Treat the deployed site as the product: deploy early and test it as a new visitor (empty wallet, no tokens) with
  Playwright. That found two bugs in the onboarding that unit tests could not.
- Keep a progress ledger file in the repo so a lost session can resume.

### Last 3 hours (the plan we should have run)
- T-3h: feature freeze, deploy, start recording the video. T-2h: video cut and uploaded. T-1h: form filled with a
  complete draft, everything pushed. Last hour: only fixes. We started the video with 70 minutes left and it cost
  us the cinematic cut we wanted.
- Submit a complete draft early; the form stays editable until the deadline.

### After submitting
- Judging includes live verification. Keep the demo alive: faucet funded, RPC not rate-limited, no risky redeploys.
- Study other submissions (see `competitors.md`), write the journal entry, record the outcome when known.

## Standing technical rules (Solana / Anchor / Next.js)

See `checklists.md` for the commands. The ones that bit us:
- **Public devnet RPC returns 429 on HTTP and on websockets.** Confirm transactions by polling `getSignatureStatuses`
  instead of the websocket path (we wrapped the connection with a `confirmTransaction` override). Use a keyed RPC for
  anything a judge will touch.
- `NEXT_PUBLIC_*` variables are inlined at build time: change one, redeploy.
- With react-query, `isError` stays true after a failed background refetch even when stale data exists; render from
  data first (`data !== undefined ? ready : isError ? error : loading`) or a refresh failure wipes the screen.
- After a transaction the UI can lag the chain. Wait for the new value to render before showing or narrating it.
- A test-token faucet is a budget: measure SOL per full user flow (a 2-member circle cost 0.0038 SOL for the busiest
  wallet) and size the drip to that; the per-IP limiter in an API route is in-memory and resets on deploy.
- The web faucet (faucet.solana.com) gives 2 airdrops per 8 hours per GitHub login, and testnet and devnet are
  different chains: check the cluster selector before requesting.
- Wallet-standard stand-in wallets (an Ed25519 key signing through WebCrypto, injected with `addInitScript`) make the
  real UI testable headlessly and also drive demo recordings. Keep that harness in every project.
- Anchor 1.2.2 on NixOS needs the Bash sandbox off; never run `cargo add`/`cargo update` in a pinned project.
- Never kill processes with `pkill -f`/`pgrep -f | xargs kill` from a tool shell: the pattern matches the shell itself
  and kills it (exit 143/144). Use the pid or `ps -eo pid,args | grep "[p]attern"`.

## Standing working rules with this user
- The user commits and pushes; print the commands (push to `main` of the project may trigger a Vercel deploy).
  No Claude attribution in commit messages. Do not suggest branches or PRs.
- The user hosts, records final media decisions and presses Submit; do the form filling and checks, stop before the
  irreversible click unless told to press it.
- Say plainly what was and was not verified (we shipped a video with two caption/frame mismatches and said so).
