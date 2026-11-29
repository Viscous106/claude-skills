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
