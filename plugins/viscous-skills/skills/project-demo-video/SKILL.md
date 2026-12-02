---
name: project-demo-video
description: Use when the user needs a demo / walkthrough / viva / project-presentation video of a web app (5-10 min, college project, portfolio, client demo) and wants either (A) Claude to record the screen and write a timed script that the user reads as voice-over, or (B) a fully AI-made video with synthetic narration. For a short cinematic hackathon trailer (under 3 min) use hackathon-demo-video instead.
---

# Project demo video (record + script, human or AI voice)

Two modes share one pipeline. Ask which one the user wants if they have not said.

| Mode | Picture | Voice | Deliverable |
|---|---|---|---|
| **A: "you record, I speak"** (default for vivas) | Claude records a scripted browser run | the **user** reads a script Claude wrote, timed to the picture | `demo.mp4` (silent), `script.md`, `read-along.html` |
| **B: fully AI** | same | Piper neural TTS, mixed in automatically | `demo-voiced.mp4` |

The trick that makes both work: **each scene's length is set by its narration** (`words / wpm`), so the script always
fits the picture and there is no re-timing step. The recorder logs real start/end times of every scene.

## 1. Understand the project first
Read the README, routes/UI and the real data. Never narrate a feature you have not seen working. List the story:
intro (who/what, ~25 s) - approach/architecture (~30 s) - the core user journey per role, in **one continuous story**
(setup -> action -> result, not a page tour) - behind-the-scenes proof (jobs, cache, tests) - close. College vivas: keep
the course's suggested split (intro 30 s, approach 30 s, key features 90 s, extras 30 s) and stay inside the length cap.

## 2. Write the config (`demo.config.mjs`, start from `scripts/demo.config.example.mjs`)
```js
export default {
  outDir: "out", viewport: {width:1280,height:720}, wpm: 135, accent: "#0d6efd",
  async setup() { /* start servers on a THROWAWAY database + seed; return { base, teardown } */ },
  scenes: [ { id, title, narration, async run(h) { ... } }, ... ],
}
```
Helpers on `h`: `open, go(hash), click, type, fill, select, nav(sidebarLabel), row(text), spot, card(html), cardOff, caption,
role(label,color), scroll, hold(sec), docOff, page, env, base`. `click/type` glide a visible cursor with a click ripple first.
Rules that avoid retakes:
- **Use a clean, isolated stack** (temp DB, own ports) seeded with realistic data; never record on the user's dev data.
- **Narration is first person, plain, 120-150 wpm, ~25-40 words per scene.** Describe what the viewer sees and *why*, do
  not read button labels aloud. Only claim things that are true and shown. Numbers shown on screen must be measured live.
- **Show the real thing for backend features**: put real command/file output on a `card()` (outbox files, `redis-cli` keys
  and measured timings, the test summary, a code snippet read from the real source file).
- Log in via the UI for each role switch (it shows the role handover); `h.role("ADMIN")` shows a corner label.
- Printable docs opened with `window.open` are captured by `fx.js` into an overlay, so they appear in the recording.
- `confirm()` dialogs are auto-accepted. Viewport resizing mid-recording does not work: show mobile with an
  `<iframe style="width:390px">` of the app inside a `card()`.
- Do **not** put secrets, personal data or private URLs on screen. Use demo accounts.

## 3. Record, then finish
```bash
S=<this skill dir>/scripts
node $S/record.mjs docs/demo/demo.config.mjs        # -> out/raw.webm + out/timeline.json   (ONLY=id1,id2 re-runs some scenes)
node $S/finish.mjs docs/demo/out                    # -> demo.mp4, script.md, read-along.html, narration.txt, lines.json
node $S/finish.mjs docs/demo/out --voice            # mode B: also demo-voiced.mp4 (Piper)
```
Environment facts (NixOS + sandboxed Claude Code):
- Headless Chrome needs `dangerouslyDisableSandbox` (it opens a Unix socket); so does `nix-shell` (writes `~/.cache/nix`).
- Playwright is found in any `node_modules` under `PLAYWRIGHT_DIR` or `~/.npm/_npx/*`; its bundled ffmpeg records the webm.
  Playwright's own Chromium does not run on NixOS (missing libs) and may be the wrong build number, so `record.mjs` falls back
  to the system `google-chrome-stable`/`chromium` automatically (or set `CHROME=/path/to/chrome`).
- The recorder clock runs ~0.35 s behind the video clock; `finish.mjs` corrects the script times (`SYNC=<s>` overrides) and
  trims the idle tail. The narration is first person: **write it so it is true for the user** (if they must declare AI use,
  do not say "I wrote/ran" about work the AI did).
- ffmpeg for the mp4: `finish.mjs` uses `ffmpeg` on PATH, else the Nix store copy, else `nix-shell -p ffmpeg`
  (always with `env -u LD_LIBRARY_PATH`, otherwise GLIBC errors).
- Piper voice model downloads on first use (huggingface.co); use `PIPER_VOICE=en/en_GB/alan/medium/en_GB-alan-medium`
  to change the voice.

## 4. Check by looking (do not skip)
```bash
ffmpeg -i out/demo.mp4 -vf "fps=1/12,scale=320:-1,tile=5x4" -frames:v 1 sheet.jpg     # then view sheet.jpg
```
Confirm: every scene shows what its narration says, no error toasts or empty pages, cards readable, total length under
the cap. A scene failure writes `out/FAILED-<id>.png`; fix the selector and re-run with `ONLY=`.

## 5. Hand over
- **Mode A (one-button flow):** serve the output folder and open the read-along page, because browsers only allow the
  microphone on `http://localhost`, not `file://`:
  `python3 -m http.server 8765 --directory <outDir>`  ->  http://localhost:8765/read-along.html
  The page has **Record my voice**: 3-2-1 countdown, then the video and the microphone start together, the script
  highlights the line to read, it stops at the end and downloads `voice.webm` (tested with Chrome's fake microphone).
  Put `voice.webm` in `<outDir>` and run `node finish.mjs <outDir> --mux voice.webm` -> `final.mp4` (picture copied,
  voice high-passed, loudness-normalised, padded with silence so it never cuts the video). Re-record as often as needed;
  the picture never changes. Any other recorder works too: mux with
  `ffmpeg -i demo.mp4 -i voice.wav -map 0:v -map 1:a -c:v copy -c:a aac -shortest final.mp4`.
  Remind the user to upload with "anyone with the link" access and paste the link in the report.
- **Mode B:** `demo-voiced.mp4`. Warn that synthetic voice is fine for demos but tell them to say AI voice was used if
  the course asks about AI use.
- Add `out/` to `.gitignore`; the config, not the video, belongs in the repo.
