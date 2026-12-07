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
- **Narration is first person, plain, ~25-40 words per scene.** Describe what the viewer sees and *why*, do
  not read button labels aloud. Only claim things that are true and shown. Numbers shown on screen must be measured live.
- **Pace target (`wpm` in the config): 2.25 words/second = 135 wpm.** Clear, comfortable narration is 2.0-2.5 words/s
  (120-150 wpm); documentary/tutorial speech is ~2.3; above 2.7 it sounds rushed, below 1.8 it drags. Every scene is made
  `words / wps + padding` long, and the read-along highlight uses the same number, so a human who follows the yellow word
  is automatically at the right speed. **Ask the user their comfortable pace** - many people reading a script off a screen
  while a video plays cannot keep 2.25 wps. Use ~1.5-2.0 wps for a nervous first-time speaker or a non-native language, and
  **1.0 wps (60 wpm)** if they ask for slow, word-by-word reading. The pace is baked into the scene lengths, so changing
  it means re-recording. Long numbers/IDs and technical terms take longer than their word count: keep them rare.
- **Length budget = words / wps + ~1.2 s per scene** (a scene is never shorter than its UI actions). With a 10-minute cap:
  at 2.25 wps you can say ~1,200 words, at 1.5 wps ~800, at **1.0 wps only ~480**. Write the script for the pace, not the
  other way round: cut words, never cut the key points or fast-forward the speaker.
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
  `node <skill>/scripts/serve.mjs <outDir> 8765`  ->  http://localhost:8765/read-along.html
  (**not** `python3 -m http.server`: it has no byte-range support, so the browser cannot seek in the video and clicking a
  word or scrubbing breaks; `serve.mjs` binds 127.0.0.1 only).
  The page has **Record my voice**: 3-2-1 countdown, then the video and the microphone start together. The script is a
  **word-by-word teleprompter**: the current word is yellow, spoken words dim, and the highlight moves at the target pace
  (word time weighted by length, with extra pause after commas/full stops), so the speaker just keeps up with the yellow
  word. Clicking a word seeks to it. It stops at the end and downloads `voice.webm` (tested with Chrome's fake microphone).
  Changed the narration text or pace only? `node finish.mjs <outDir> --page-only` rebuilds script + page without re-encoding.
  Put `voice.webm` in `<outDir>` and run `node finish.mjs <outDir> --mux voice.webm` -> `final.mp4` (picture copied,
  voice high-passed, loudness-normalised, padded with silence so it never cuts the video). Re-record as often as needed;
  the picture never changes. Any other recorder works too: mux with
  `ffmpeg -i demo.mp4 -i voice.wav -map 0:v -map 1:a -c:v copy -c:a aac -shortest final.mp4`.
  Remind the user to upload with "anyone with the link" access and paste the link in the report.
- **Mode B:** `demo-voiced.mp4`. Warn that synthetic voice is fine for demos but tell them to say AI voice was used if
  the course asks about AI use.
- Add `out/` to `.gitignore`; the config, not the video, belongs in the repo.
