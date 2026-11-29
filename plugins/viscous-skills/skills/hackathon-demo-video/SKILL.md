---
name: hackathon-demo-video
description: Use when the user needs a hackathon / product demo video (under 3 minutes) for a web app, dApp or CLI, especially a submission video. Covers the story structure that stood out in real submissions, how to record the live product with Playwright (cursor, spotlight, captions, fast-forward), cutting with ffmpeg, adding a human-sounding voice with Piper, and the timing plan. Use it at the START of a hackathon, not the last hour.
---

# Hackathon demo video

Built from a real run (Dev3pack Global Hackathon, Nov 2026, fundsCircle) plus a survey of 16 competing
submissions from the same hackathon. Numbers below are measured, not guessed.

## What the competition actually looked like (16 YouTube demos, 55-411 s)

- **Most were raw screen recordings.** 8 of 16 had 0.7 cuts per minute or fewer (scene-detect), several were one
  uninterrupted take, one was a phone recording of a voice chat with an AI. Many showed the whole browser chrome and
  taskbar, so the product was tiny and unreadable.
- **5 of 16 ran over 3:00** (411 s, 333 s, 288 s, 206 s, 187 s) against a "strictly under 3 minutes" rule. One was silent.
  Being short, clean and inside the limit is already a win.
- **The ones that looked sleek and cinematic** all did the same few things:
  - **TAB** (130 s): motion-graphic slides on a dark brand-glow background (big stat cards "EUR 50-100k unclaimed",
    "Why Solana" tiles), side-by-side phone mockups (attendee / stall), a small face-cam bottom-right, burned-in subtitles.
  - **HOLDBACK** (173 s): opens with a *story* (a fake "wallet security" notification at 23:40), a giant sourced number
    ("$17B stolen in 2025"), a one-line turn ("So we built one."), a live-product clip labelled "Live on devnet - recorded
    from the site", a layered architecture diagram, an honest adversarial slide ("We tried to rob it" / "4 of 44 not
    caught: what it doesn't catch"), a "Made real by" sponsor grid, then back to the opening image.
  - **Pactline** (80 s): kinetic typography, gradient backdrop, the product in a floating frame with labelled callouts
    ("Fastest measured", "Provider-agnostic"), numbered chapter lines, closing one-liner "One gateway. Every model."
  - **PayOn** (187 s): real-world footage first (a phone scanning a QR at a street stall), then the product, then the
    terminal, with a short lower-left label on every screen.
- **Weak spots to avoid:** tiny UI with the OS taskbar visible; long unedited walkthroughs; narration that reads UI
  labels aloud; no hook; no closing line; silence.

## Rules that follow from that

1. **Hook in 3 seconds, story before product.** A concrete human moment or one big sourced number, then one line turning
   to the product ("So we built one."). Never open on the logo or the home page.
2. **Show it working, live.** Judges discount mockups. Record the real flow on the real network, label it
   ("Live on devnet"), and *also* show the failure case the product is built for (ours: a missed payment covered by the
   deposit).
3. **Chapters.** Three beats ("Act I / II / III" or "01 Discover / 02 Compare / 03 Settle") give a 2:30 video a shape.
4. **A label on every screen** (short, lower third) and big readable text: crop to the product, hide browser chrome,
   zoom the camera into the part that matters, spotlight the number being discussed.
5. **Show the limits.** One honest slide ("what it doesn't catch") reads as confidence.
6. **Voice or face-cam.** A silent video loses to a narrated one. Human-sounding TTS is fine; captions always.
7. **Length 2:10 to 2:40.** Hard cap 3:00, so leave 20 s of margin. Close on one line + repo URL + live URL + program address.
8. **Start recording at T-3h, not T-1h.** Our full take failed at the last hour; a late fallback cost us the cinematic cut.

## Pipeline that worked (all offline except the chain and the TTS model download)

Files in `assets/`:
- `demo-fx.js`: overlay library injected with `ctx.addInitScript` (title cards with word-by-word reveal, chapter
  lower-thirds, animated cursor + click ripple, pulsing spotlight, camera zoom, red flash/shake, "fast-forward" badge).
- `record-demo.example.ts`: the recorder. Playwright `recordVideo` at 1280x720, one visible page, burned-in captions,
  `clickOn()` that glides the cursor before every click, `fast()` that marks waits for fast-forward and writes
  `marks.json`, extra browsers as teammates.
- `edit-demo.mjs`: reads `marks.json`, speeds the marked waits up (>= 6x, auto-scaled to hit a target length), writes mp4.
- `voice-mix.py`: Piper narration from `[[start_seconds, text], ...]`, mixed over the music bed, muxed under the video.

Steps:
1. **Stage the product.** Use a clean production-like build (`next build && next start`), list filter so the home
   page shows only demo data, wallets/accounts created fresh so the empty-state onboarding is part of the film.
2. **Record** with `record-demo.example.ts` (adapt the selectors and captions). Headless Chrome needs the sandbox
   disabled; screenshots in a hidden-workspace headed Chrome can hang, headless `recordVideo` does not.
3. **Cut:** `node edit-demo.mjs`. ffmpeg on NixOS: `env -u LD_LIBRARY_PATH nix-shell -p ffmpeg --run '...'`
   (the host `LD_LIBRARY_PATH` breaks it with a GLIBC error). Newer ffmpeg wants `-/filter_complex file`, not
   `-filter_complex_script`.
4. **Check by looking.** Contact sheet: `ffmpeg -i v.mp4 -vf "fps=1/10,scale=320:-1,tile=5x3" -frames:v 1 sheet.jpg`
   and read it. Sample offset: `fps=1/N` picks frames at N/2, 3N/2, ... Check duration < 180 s.
5. **Voice.** Get a Piper voice (see `voice-mix.py` header; en_US-lessac-medium sounds natural, 63 MB), write the
   lines with start times taken from when each caption appears in the *cut* video, run
   `env -u LD_LIBRARY_PATH nix-shell -p piper-tts ffmpeg python3 --run "python3 voice-mix.py v.mp4 lines.json out.mp4"`.
   It warns when a line overruns the next. espeak-ng is much more robotic; avoid it.
6. **Upload** unlisted (YouTube/Loom), open the link logged-out, then paste it in the form and the README.

## Things that went wrong (so they don't again)

- **Bot teammates that run as scripts** (separate processes polling the chain) stalled after round 1 on the public RPC
  and gave a wrong storyline twice. Real browsers with the same wallet stand-in were reliable but slower. For anything
  with a "skip" beat, wait until the screen shows exactly the state you will narrate (we polled the DOM for exactly one
  "Missed") and cap the wait.
- **Stale UI after a transaction:** the chain was right but the page still showed the old balance. Wait for the new
  value to appear before showing or narrating it (`getByText("200 tokens")`).
- **Captions must match the frame.** Write them from what the recording shows, not from the plan; re-read the contact sheet.
- **Public RPC limits:** four browsers plus bots hit 429s and a join took 2 minutes. Use a keyed RPC or fewer actors.
- **Funding:** test wallets drained the faucet's SOL; measure the cost of a whole flow before sizing a faucet.
- **Splice if the full take fails:** a good cinematic opening (cold open + title, ~18 s) cut onto the last working
  body saved the deadline. Keep every take until the final is uploaded.

## Research a field of competitors (read-only, public pages)

Playwright to the project gallery, open each project page, take the link on the "Watch demo"/"Demo video" button; then
`yt-dlp --skip-download --print '%(duration)s|%(title)s|%(id)s'`, download at 360p, and measure with ffmpeg:
cuts per minute `select='gt(scene,0.25)',showinfo`, loudness `volumedetect`, and a contact sheet per video.
View counts are useless this early (0 to 3 views); judge by content.
