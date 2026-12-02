#!/usr/bin/env node
// Turns outDir/raw.webm + timeline.json into the deliverables.
//
//   node finish.mjs <outDir> [--voice]
//
// always:   demo.mp4 (silent screen recording), script.md (timed narration), read-along.html (video + highlighted
//           script, for reading the voice-over live), narration.txt, lines.json
// --voice:  demo-voiced.mp4 (AI voice mixed in with Piper; needs `piper` + voice.onnx, see voice-mix.py)
import fs from "node:fs";
import path from "node:path";
import { execFileSync, execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(process.argv[2] ?? ".");
const voice = process.argv.includes("--voice");
const raw = JSON.parse(fs.readFileSync(path.join(outDir, "timeline.json"), "utf8"));
// Playwright's video clock starts ~0.35 s before the recorder's clock (measured: intro card at 0.87 s in the video,
// 1.20 s in the timeline). Shift the script times so they line up with the picture; override with SYNC=<seconds>.
const SYNC = Number(process.env.SYNC ?? 0.35);
const scenes = raw.scenes.map((s) => ({ ...s, start: Math.max(0, s.start - SYNC), end: Math.max(0, s.end - SYNC) }));
const total = scenes.length ? scenes[scenes.length - 1].end + 1.0 : raw.total;   // also trims the idle tail while the browser closes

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
run(`ffmpeg -y -loglevel error -i "${path.join(outDir, "raw.webm")}" -t ${total.toFixed(2)} -vf fps=30,format=yuv420p -c:v libx264 -crf 20 -preset medium -movflags +faststart "${mp4}"`);
console.log("wrote", mp4);

// --- script, lines, read-along ------------------------------------------------------------------------------------
const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const wc = (t) => t.trim().split(/\s+/).filter(Boolean).length;
const md = [`# Voice-over script`, ``, `Total length: **${mmss(total)}**. Read each block while its time range plays; the picture is already timed to fit.`, ``];
scenes.forEach((s, i) => {
  md.push(`## ${i + 1}. ${s.title}  \`${mmss(s.start)} - ${mmss(s.end)}\`  (${wc(s.narration)} words)`, ``, s.narration || "_(no narration)_", ``);
});
fs.writeFileSync(path.join(outDir, "script.md"), md.join("\n"));
fs.writeFileSync(path.join(outDir, "narration.txt"), scenes.map((s) => s.narration).join("\n\n"));
fs.writeFileSync(path.join(outDir, "lines.json"), JSON.stringify(scenes.filter((s) => s.narration).map((s) => [Number((s.start + 0.3).toFixed(2)), s.narration]), null, 1));

const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
fs.writeFileSync(path.join(outDir, "read-along.html"), `<!doctype html><meta charset="utf-8"><title>Read along</title>
<style>
 body{margin:0;font-family:system-ui,sans-serif;background:#0b1220;color:#e8eefc;display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);height:100vh}
 video{width:100%;background:#000;align-self:start}
 #left{padding:12px}#list{overflow:auto;padding:12px 18px}
 .s{padding:10px 14px;margin:8px 0;border-left:4px solid #2b3a63;border-radius:6px;opacity:.45;transition:.25s;font-size:19px;line-height:1.5}
 .s b{display:block;font-size:12px;letter-spacing:.1em;color:#7aa2ff;margin-bottom:2px}
 .s.on{opacity:1;background:#16254a;border-color:#4d8bff;font-size:26px}
 #bar{display:flex;gap:10px;align-items:center;margin:10px 0;flex-wrap:wrap}
 button{font:600 16px system-ui;padding:10px 16px;border-radius:8px;border:0;background:#4d8bff;color:#fff;cursor:pointer}
 button:disabled{opacity:.4;cursor:default} #stop{background:#d9455f} #st{font-size:14px;opacity:.85}
 #count{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;font:700 220px system-ui;color:#fff;text-shadow:0 0 40px #000;pointer-events:none}
 @media(max-width:900px){body{grid-template-columns:1fr;height:auto}}
</style>
<div id="left"><video id="v" src="demo.mp4" controls></video>
 <div id="bar"><button id="rec">&#9679; Record my voice</button><button id="stop" disabled>&#9632; Stop</button><span id="st"></span></div>
 <p style="opacity:.6">Press <b>Record my voice</b>: after a 3-2-1 countdown the video and your microphone start together. Read the highlighted text. It stops by itself at the end and downloads <b>voice.webm</b>.</p></div>
<div id="count"></div>
<div id="list">${scenes.map((s, i) => `<div class="s" data-a="${s.start}" data-b="${s.end}"><b>${i + 1}. ${esc(s.title)} · ${mmss(s.start)}</b>${esc(s.narration)}</div>`).join("")}</div>
<script>
 const v=document.getElementById('v'),els=[...document.querySelectorAll('.s')];
 v.ontimeupdate=()=>{els.forEach(e=>{const on=v.currentTime>=+e.dataset.a&&v.currentTime<+e.dataset.b;if(on&&!e.classList.contains('on'))e.scrollIntoView({block:'center',behavior:'smooth'});e.classList.toggle('on',on)})};
 els.forEach(e=>e.onclick=()=>{v.currentTime=+e.dataset.a;v.play()});
 // ---- record voice + play video together ----
 const $=id=>document.getElementById(id); let rec,chunks=[],stream;
 async function start(){
  try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:true,channelCount:1}})}
  catch(e){$('st').textContent='Microphone not available: '+e.message+'. Open this page through http://localhost (see SKILL.md), not file://, and allow the microphone.';return}
  v.pause(); v.currentTime=0; v.controls=false; $('rec').disabled=true;
  for(const n of [3,2,1]){$('count').textContent=n; await new Promise(r=>setTimeout(r,1000))} $('count').textContent='';
  chunks=[]; rec=new MediaRecorder(stream); rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}; rec.onstop=save;
  rec.start(); await v.play(); $('stop').disabled=false; $('st').textContent='recording... read the highlighted text';
 }
 function stop(){ if(rec&&rec.state!=='inactive'){rec.stop(); stream.getTracks().forEach(t=>t.stop()); v.pause(); $('stop').disabled=true;} }
 function save(){
  const ext=(rec.mimeType||'').includes('ogg')?'ogg':'webm', blob=new Blob(chunks,{type:rec.mimeType}), a=document.createElement('a');
  a.href=URL.createObjectURL(blob); a.download='voice.'+ext; a.click();
  $('st').textContent='saved voice.'+ext+' ('+Math.round(blob.size/1024)+' KB). Move it next to demo.mp4, then run: node finish.mjs <this folder> --mux voice.'+ext;
  $('rec').disabled=false; v.controls=true;
 }
 v.onended=stop; $('rec').onclick=start; $('stop').onclick=stop;
</script>`);
console.log("wrote script.md, narration.txt, lines.json, read-along.html");

if (voice) {
  const py = path.join(HERE, "voice-mix.py");
  console.log("mixing AI voice (Piper)...");
  execSync(`env -u LD_LIBRARY_PATH nix-shell -p piper-tts ffmpeg python3 --run 'cd "${outDir}" && python3 "${py}" demo.mp4 lines.json demo-voiced.mp4'`, { stdio: "inherit" });
}
