# Journal (append-only, newest at the bottom)

Template:
```
## YYYY-MM-DD <project / event>
- **What we built / did:**
- **Result / Outcome:** (placement, score, feedback; "pending" until known, then update)
- **Numbers:** (time spent per phase, tests, costs, latency, counts)
- **What worked:**
- **What failed (and why):**
- **Decisions (and what they cost if wrong):**
- **Next time:**
```

## 2026-11-05..07 ETHGlobal Mumbai, project Mergit (existing project, Continuity Track): Arkiv + ENS
- **What we built / did:** Mergit is a trust and settlement layer for autonomous agent work (Rust runtime and control
  plane, Foundry contracts on Base Sepolia, a web app; GPL-3.0, repo mergit-io/mergit). It existed before the event, so
  the entry was in ETHGlobal's *Continuity Track*: new integrations on an existing project, judged on what is new.
  - **Arkiv ("Build on Arkiv (existing projects)"):** every exploring routing decision (already stored in Postgres) is
    mirrored as a public entity on Arkiv's Rabdi testnet and read back through `GET /v0/plans/{uuid}/arkiv-suggestions`
    and a "View on Arkiv" button. Writes go through a small Node sidecar using the official JS SDK; Postgres stays the
    source of truth; the mirror is best-effort so an Arkiv outage cannot break a request.
  - **ENS ("Best Integration of ENSv2 into an Existing Project", $3,000: $2,000 first, $1,000 second):** agents get
    names under `mergit.eth` on Ethereum mainnet; money and receipts stay on Base Sepolia. Two-way trust: the name's
    ENSIP-25 `agent-registration[...]` record points to the agent and the agent's registration file points back; the
    page shows no tick unless both agree. Records for reputation mirror, operator and a final-ledger hash. Every name,
    record and owner is read from mainnet at runtime (no hard-coded values). Fork tests against real mainnet and Base
    Sepolia state.
- **Result / Outcome:** **2nd place in the Arkiv track** (reported by the user; the team's journal site says "Shipped,
  and placed second at ETHGlobal"). *To confirm and record:* prize amount, and the ENS track result (not stated in
  the repo).
- **Numbers:** ENS: 2 new registered agents, mainnet steps written as a dry-run-by-default runbook; Arkiv: 5 write-up
  files (`schema`, `why-arkiv`, `how-you-use-arkiv`, `reach`, `friction`), one query anyone can run against the public
  RPC, one entity link on the explorer, one service wallet address published.
- **What worked (the winning pattern, from a real placement):**
  1. **Answer the track's own questions in writing.** The Arkiv write-ups mirror the prize rubric: "If this sat in
     Postgres, what would we lose?" (answer: provability to someone outside Mergit, since an append-only table is
     only trusted if you trust the operator), "what did we keep off Arkiv and why", "who uses this and will it ship
     after the event?" (yes: the mirror is best-effort and stays on).
  2. **Draw the line between old and new.** The README states the exact commit (`804f5f5`) that is the pre-existing
     system and says everything after it is the event's work. Judges of a Continuity track need that.
  3. **Make it checkable in one command.** A runnable `arkiv_query` with the real plan id and owner address, a public
     explorer link to one entity, `npm run gate` reading live mainnet state, fork tests behind an env var.
  4. **Write real friction feedback, verified live.** The Arkiv Python SDK targets a different, incompatible network
     (different write address, rejects `includeData`); the node returns no payload/content-type field; query literals
     need `str('...')` and unquoted `addr(0x..)`. Each point lists how to reproduce it. An earlier version had made
     claims from reading source and was corrected after live testing: only claim what you ran.
  5. **State limits and status plainly** ("mainnet one-shot not run yet at this commit", draft ENSIPs, manual agent
     creation in v0, CSP report-only). **AI disclosure** written into the README.
  6. A **design doc first** (HLD with Locked / Open decisions, prize rules and what judges check, risks) before code.
- **What failed / rough edges:** a stash conflict left `<<<<<<< Updated upstream` markers inside the mergit README's
  Arkiv section (found 29 Nov, not yet fixed when this entry was written); Alchemy's free tier only allows a
  10-block log range while Base Sepolia makes 5 blocks a second (switched the gateway to PublicNode, `LOG_RANGE`
  configurable); ENS roles scope to a whole resolver, so operators get no ENS role and Mergit's key writes after
  checking ownership on Base.
- **Decisions (and cost if wrong):** keep Postgres as the source of truth with Arkiv/ENS as public mirrors (less
  decentralised, safer for money paths); testnet only; ENS mainnet writes gated behind explicit `--execute`.
- **Next time:** keep this exact documentation habit for every prize track (rubric Q&A file, old-vs-new boundary,
  one-command verification, verified friction notes, limits, AI disclosure); it is the clearest difference between
  this placement and a build that only shows features.

## 2026-11-27..29 Dev3pack Global Hackathon (Solana), project fundsCircle
- **What we built:** an on-chain rotating savings circle (chit fund / ajo / tanda). Anchor program with 6 instructions
  and 42 LiteSVM tests; Next.js 16 app (create, join, pay, pay out, claim, test-token and SOL faucet); devnet program
  `7HYXLtECnU5YvpWzgevR3DVaq7Wbjd1gG5SbR1nf5fod`; live at fundscircle.vercel.app; repo Viscous106/fundscircle (MIT). Solo.
  Deposit-covered defaults: a member's own deposit pays any missed share; deposit = contribution x (members-1) is a
  full guarantee. Submitted on the dashboard at about 12:18 IST on 29 Nov (status "Submitted"), DeFi partner track.
- **Result / Outcome:** pending. (Fill in: top-100 or not, placement, judge feedback, prizes.)
- **Numbers:**
  - Field: 470 projects, 707 builders, 71 countries. Judging: stage 1 scored -> top 100; stage 2 code + live demo.
  - 179 app unit tests, 14 chain integration tests, 42 Rust tests; full UI E2E in 140-189 s on devnet.
  - One whole 2-member circle costs the busiest wallet 0.0038 SOL; the faucet drip was cut 0.03 -> 0.01 SOL.
  - Faucet ended at 0.12 SOL, deployer at 0.0106 SOL: devnet SOL was the scarcest resource all day.
  - Demo video 2:28; competitor demos 55-411 s, 5 of 16 over the 3:00 limit.
  - Time: video work started with ~70 min left; form was completely empty until the last 20 minutes, then took
    ~10 minutes to fill because the DeFi track opened 3 extra required fields and logo + banner uploads.
- **What worked:**
  - Test-first Rust program plus an independent review (found 3 real bugs).
  - Playwright review of the deployed site as a new visitor (found the SOL onboarding gap, the stale-state bug, the
    websocket 429 hang).
  - Stand-in wallet harness for headless UI tests and for recording the demo.
  - Filling the submission form with Playwright by setting values in the page (the visible-wait failed on a hidden
    workspace; React inputs need the native value setter plus `input`/`change` events).
  - Splicing a working cinematic intro onto the last good body when the full cinematic take failed.
  - Piper (en_US-lessac-medium) for a natural narration track; captions-timed lines; espeak was too robotic.
- **What failed (and why):**
  - Bot teammates as separate scripts stalled after round 1 on the public RPC, twice; real browser players were
    reliable but slow (a join took ~2 min with 4 browsers on the public RPC).
  - A caption claimed "deposit drops 300 to 200" while the page still showed 300 (stale UI) and another said one
    member missed when three did. We shipped with these and disclosed them.
  - Moving the video to the last hour; a stray attempt to read the cutoff as 12:30 (it was later; the dashboard
    banner and schedule disagreed). Read the countdown, do not infer it.
  - Devnet SOL: the web faucet quota (2 per 8 h) was burned on testnet by mistake.
  - `pkill -f` killed the tool shell (exit 143).
- **Decisions (and cost if wrong):**
  - Chose the Best DeFi App partner track for a savings circle: loose fit, added required fields; cost: time.
  - Did not force the full deposit on-chain (creator chooses; UI shows coverage): honest but weaker guarantee.
  - Public devnet RPC with polling confirmation instead of a keyed RPC: cost: slow, flaky demo under load.
  - Kept the faucet in the app (mint authority key in Vercel env): great UX, but a funded-SOL liability for judges.
- **Next time:**
  1. Day 1: read the form, make the assets, get a keyed RPC and 5 SOL, decide the track on purpose.
  2. Video at T-3h with a story hook (real moment or a sourced number), a "what it doesn't cover" slide, a human voice.
  3. Keep the live demo judge-proof: fund the faucet, load test with 5 parallel visitors, check from a clean browser.
  4. Prefer an idea where a partner track fits for real; consider a mobile (Seeker) angle: 12 phones were on offer.
  5. Fill the outcome line here when results are published, then re-rank these lessons by what judges said.
