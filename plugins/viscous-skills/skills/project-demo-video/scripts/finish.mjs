#!/usr/bin/env node
// Turns outDir/raw.webm + timeline.json into the deliverables.
//
//   node finish.mjs <outDir> [--voice] [--page-only]
//   node finish.mjs <outDir> --mux voice.webm
//
// always:     demo.mp4 (silent screen recording), script.md (timed narration), read-along.html (video + record button +
//             word-by-word highlighted script), narration.txt, lines.json
// --page-only: only rewrite script.md / read-along.html / lines.json (skip the slow video encode)
// --voice:    demo-voiced.mp4 (AI voice mixed in with Piper; needs `piper` + voice.onnx, see voice-mix.py)
// --mux F:    put the user's recorded voice F under demo.mp4 -> final.mp4
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { buildReadAlong } from "./readalong.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(process.argv[2] ?? ".");
const voice = process.argv.includes("--voice");
const pageOnly = process.argv.includes("--page-only");
const raw = JSON.parse(fs.readFileSync(path.join(outDir, "timeline.json"), "utf8"));
// Playwright's video clock starts ~0.35 s before the recorder's clock (measured: intro card at 0.87 s in the video,
// 1.20 s in the timeline). Shift the script times so they line up with the picture; override with SYNC=<seconds>.
const SYNC = Number(process.env.SYNC ?? 0.35);
const scenes = raw.scenes.map((s) => ({ ...s, start: Math.max(0, s.start - SYNC), end: Math.max(0, s.end - SYNC) }));
const total = scenes.length ? scenes[scenes.length - 1].end + 1.0 : raw.total;   // also trims the idle tail while the browser closes
const wps = (raw.wpm ?? 135) / 60;                                               // words per second the scenes were sized for

// --- ffmpeg: PATH, then the Nix store, then nix-shell -------------------------------------------------------------
function ffmpegCmd() {
  const clean = "env -u LD_LIBRARY_PATH";
  try { execSync("command -v ffmpeg", { stdio: "pipe" }); return `${clean} ffmpeg`; } catch { /* next */ }
  try {
    const p = execSync("ls -d /nix/store/*-ffmpeg-*-bin/bin/ffmpeg 2>/dev/null | tail -1", { encoding: "utf8" }).trim();
    if (p) return `${clean} ${p}`;
  } catch { /* next */ }
  return null;
}
const FF = ffmpegCmd();
const run = (cmd) => (FF ? execSync(cmd.replace(/^ffmpeg/, FF), { stdio: "inherit" })
  : execSync(`env -u LD_LIBRARY_PATH nix-shell -p ffmpeg --run '${cmd}'`, { stdio: "inherit" }));

// --mux <voice file>: put the user's recorded voice under demo.mp4 -> final.mp4 (no re-encode of the picture)
const muxAt = process.argv.indexOf("--mux");
if (muxAt > -1) {
  const voiceFile = path.resolve(outDir, process.argv[muxAt + 1] ?? "voice.webm");
  const out = path.join(outDir, "final.mp4");
  // light clean-up: remove rumble, even out loudness; pad with silence so a short recording never cuts the video
  run(`ffmpeg -y -loglevel error -i "${path.join(outDir, "demo.mp4")}" -i "${voiceFile}" -map 0:v -map 1:a -c:v copy -af "highpass=f=70,loudnorm=I=-16:TP=-1.5:LRA=11,apad" -c:a aac -b:a 160k -shortest -movflags +faststart "${out}"`);
  console.log("wrote", out);
  process.exit(0);
}

const mp4 = path.join(outDir, "demo.mp4");
if (!pageOnly) {
  run(`ffmpeg -y -loglevel error -i "${path.join(outDir, "raw.webm")}" -t ${total.toFixed(2)} -vf fps=30,format=yuv420p -c:v libx264 -crf 20 -preset medium -movflags +faststart "${mp4}"`);
  console.log("wrote", mp4);
}

// --- script, lines, read-along ------------------------------------------------------------------------------------
const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const wc = (t) => t.trim().split(/\s+/).filter(Boolean).length;
const md = [`# Voice-over script`, ``,
  `Total length: **${mmss(total)}**. Pace: **${wps.toFixed(2)} words/second (${Math.round(wps * 60)} wpm)**. Read each block while its time range plays; the picture is already timed to fit.`, ``];
scenes.forEach((s, i) => {
  md.push(`## ${i + 1}. ${s.title}  \`${mmss(s.start)} - ${mmss(s.end)}\`  (${wc(s.narration)} words)`, ``, s.narration || "_(no narration)_", ``);
});
fs.writeFileSync(path.join(outDir, "script.md"), md.join("\n"));
fs.writeFileSync(path.join(outDir, "narration.txt"), scenes.map((s) => s.narration).join("\n\n"));
fs.writeFileSync(path.join(outDir, "lines.json"), JSON.stringify(scenes.filter((s) => s.narration).map((s) => [Number((s.start + 0.3).toFixed(2)), s.narration]), null, 1));
fs.writeFileSync(path.join(outDir, "read-along.html"), buildReadAlong(scenes, wps, total));
console.log("wrote script.md, narration.txt, lines.json, read-along.html");

if (voice) {
  const py = path.join(HERE, "voice-mix.py");
  console.log("mixing AI voice (Piper)...");
  execSync(`env -u LD_LIBRARY_PATH nix-shell -p piper-tts ffmpeg python3 --run 'cd "${outDir}" && python3 "${py}" demo.mp4 lines.json demo-voiced.mp4'`, { stdio: "inherit" });
}
