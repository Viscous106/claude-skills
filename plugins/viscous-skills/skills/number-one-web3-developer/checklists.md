# Checklists

## Hackathon day 1 (first hour)
- [ ] Read rules, FAQ, form fields, judging criteria, deadline countdown (screenshot the countdown, note the timezone).
- [ ] Write the field list; prepare logo (1:1), banner (3:1-4:1), 3 screenshots (<1 MB each), tagline (<=120 chars),
      description (<=300 words), tech-stack names as the form spells them.
- [ ] Track decision with reasons; list each track's qualification checks.
- [ ] Keyed RPC; devnet SOL from at least two faucets; faucet/deployer keys gitignored (`.keys/`, `.vercelignore`).
- [ ] Repo public from the start, MIT, README skeleton with program address and TODO markers for live/video links.
- [ ] Progress ledger file; milestone plan with freeze times.

## Before the feature freeze (T-3h)
- [ ] Deploy; open the live URL in a private window as a new visitor with an unfunded wallet; complete the main flow.
- [ ] 5 parallel visitors against the live app (rate limits, faucet budget).
- [ ] Faucet/treasury balance >= (expected visitors x measured cost) x 3.
- [ ] Hide or label stray test data (list cutoff), seed 1-2 healthy example records.
- [ ] Stage the demo data; record the video (see `hackathon-demo-video`).

## Pre-submit (T-1h)
- [ ] Form complete incl. track-specific extra fields; links open logged-out; video < 3:00 and plays logged-out.
- [ ] README: live URL, video URL, program address, how to run, honest limits. Everything committed and pushed.
- [ ] Submit a complete draft; then only fix, do not refactor.

## After submitting
- [ ] Keep the demo alive and funded until judging ends; no risky redeploys.
- [ ] Study other entries (`competitors.md`), write the journal entry, set a reminder to fill the Outcome line.

## New Anchor project (NixOS)
- [ ] Anza install + avm; Bash sandbox off for anchor; project-local keypair (`.keys/deployer.json`), explicit
      `--keypair/--url` flags, never `solana config set`.
- [ ] LiteSVM tests first; independent review pass before deploy; publish the IDL on-chain.
- [ ] `pnpm` build scripts blocked: call `node_modules/.bin/*` directly.

## Live-site verification script (reuse)
Fresh wallet (stand-in) connects -> told it lacks SOL -> one click gets tokens and SOL -> primary action works.
Reference implementation: fundscircle `scripts/check-onboarding.ts`, `scripts/e2e-ui.ts`, `scripts/wallet-mock.ts`.

## Sponsor / partner track submission (from the ETHGlobal win)
- [ ] Re-read the track page; list its rubric questions and answer each in `docs/<track>/*.md`.
- [ ] README section: what is new at this event vs pre-existing (commit hash), what is mirrored vs source of truth.
- [ ] One command or query a judge can run in under a minute; public explorer link; published service-wallet address.
- [ ] Friction notes (verified live, with reproduction), limits, current status line, AI-assistance disclosure.
- [ ] Mainnet-touching steps behind an explicit flag; fork tests gated by env vars; no hard-coded displayed values.
