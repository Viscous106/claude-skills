// Builds read-along.html: the video, a record-my-voice button, and a teleprompter that highlights the script WORD BY WORD.
//
// Pace: each scene's words are spread from (scene start + LEAD) at `wps` words per second. Longer words and the pauses after
// commas / full stops take proportionally longer, so the highlight moves the way a person speaks. The recorder sized every
// scene to words / wps + padding, so the whole scene's text always fits inside the scene.
//
// Comfortable narration: 2.0-2.5 words/s (120-150 wpm). Default 2.25 (135 wpm). Faster than 2.7 starts to sound rushed.
const LEAD = 0.3;   // seconds after a scene starts before the first word

const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Start time of every word of a scene (seconds). Weight = letters + 2, plus a pause after punctuation. */
export function wordTimes(narration, start, wps) {
  const words = narration.trim().split(/\s+/).filter(Boolean);
  const weight = (w) => w.replace(/[^\p{L}\p{N}]/g, "").length + 6 + (/[.!?:]$/.test(w) ? 6 : /[,;]$/.test(w) ? 3 : 0);   // +6 keeps short words from flashing past
  const total = words.reduce((n, w) => n + weight(w), 0);
  const span = words.length / wps;                       // seconds the whole narration should take
  let acc = 0;
  return words.map((w) => { const t = start + LEAD + (span * acc) / total; acc += weight(w); return { w, t }; });
}

export function buildReadAlong(scenes, wps, total) {
  const blocks = scenes.filter((s) => s.narration).map((s, i) => {
    const words = wordTimes(s.narration, s.start, wps);
    const endT = s.start + LEAD + s.narration.trim().split(/\s+/).length / wps;
    const spans = words.map((x, k) => `<span class="w" data-t="${x.t.toFixed(2)}" data-e="${(words[k + 1]?.t ?? endT).toFixed(2)}">${esc(x.w)}</span>`).join(" ");
    return `<section class="sc" data-a="${s.start.toFixed(2)}" data-b="${s.end.toFixed(2)}"><h3>${i + 1}. ${esc(s.title)} <small>${mmss(s.start)}</small></h3><p>${spans}</p></section>`;
  }).join("\n");

  return `<!doctype html><meta charset="utf-8"><title>Read along</title>
<style>
 *{box-sizing:border-box}
 body{margin:0;font-family:system-ui,sans-serif;background:#0b1220;color:#e8eefc;display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);height:100vh}
 #left{padding:12px;overflow:auto} video{width:100%;background:#000;border-radius:8px}
 #bar{display:flex;gap:10px;align-items:center;margin:10px 0;flex-wrap:wrap}
 button{font:600 16px system-ui;padding:10px 16px;border-radius:8px;border:0;background:#4d8bff;color:#fff;cursor:pointer}
 button:disabled{opacity:.4;cursor:default} #stop{background:#d9455f}
 #st{font-size:14px;opacity:.85} .hint{opacity:.6;font-size:14px;line-height:1.5}
 #pace{margin-top:6px;font-size:14px;color:#9ec1ff}
 #list{overflow:auto;padding:10px 26px 55vh;scroll-behavior:smooth}
 .sc{margin:0 0 26px;opacity:.5;transition:opacity .3s} .sc.on{opacity:1}
 h3{margin:0 0 6px;font-size:13px;letter-spacing:.1em;text-transform:uppercase;color:#7aa2ff} h3 small{opacity:.7;margin-left:6px}
 p{margin:0;font-size:30px;line-height:1.55;font-weight:500}
 .w{padding:1px 3px;border-radius:5px;transition:background .08s,color .08s}
 .w.done{color:#6c7aa0}
 .w.cur{background:#ffd23f;color:#111;box-shadow:0 0 0 3px #ffd23f}
 #count{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;font:700 220px system-ui;color:#fff;text-shadow:0 0 40px #000;pointer-events:none}
 @media(max-width:900px){body{grid-template-columns:1fr;height:auto}}
</style>
<div id="left">
 <video id="v" src="demo.mp4" controls></video>
 <div id="bar"><button id="rec">&#9679; Record my voice</button><button id="stop" disabled>&#9632; Stop</button><span id="st"></span></div>
 <div id="pace">Target pace: ${wps.toFixed(2)} words/second (${Math.round(wps * 60)} words/minute). Speak with the yellow word.</div>
 <p class="hint">Press <b>Record my voice</b>: after a 3-2-1 countdown the video and your microphone start together. Read along with the
 yellow word &mdash; if you are ahead of it, slow down; if you are behind, speed up a little. It stops at the end and downloads
 <b>voice.webm</b>. You can also just press play to rehearse; the highlight follows the video.</p>
</div>
<div id="list">${blocks}</div>
<div id="count"></div>
<script>
 const v=document.getElementById('v'), $=id=>document.getElementById(id);
 const secs=[...document.querySelectorAll('.sc')];
 const words=[...document.querySelectorAll('.w')].map(e=>({e,t:+e.dataset.t,x:+e.dataset.e}));
 let cur=-1, curSec=null;
 function paint(){
  const t=v.currentTime; let i=-1;
  for(let k=0;k<words.length;k++){ if(words[k].t<=t) i=k; else break; }      // last word whose time has come
  if(i!==cur){
   if(cur<0||i<0||Math.abs(i-cur)>1){            // a jump (seek / restart): repaint everything
    for(let k=0;k<words.length;k++) words[k].e.className='w'+(k<i?' done':k===i?' cur':'');
   } else {                                      // normal playback: only the two words that changed
    words[cur].e.className='w'+(cur<i?' done':'');
    words[i].e.className='w cur';
   }
   cur=i;
  }
  const s=secs.find(s=>t>=+s.dataset.a&&t<+s.dataset.b);
  if(s!==curSec){ secs.forEach(x=>x.classList.toggle('on',x===s)); curSec=s; if(s) s.scrollIntoView({block:'start',behavior:'smooth'}); }
  else if(i>=0 && !v.paused){ const r=words[i].e.getBoundingClientRect(), L=$('list').getBoundingClientRect();
   if(r.bottom>L.bottom-L.height*0.35||r.top<L.top) words[i].e.scrollIntoView({block:'center',behavior:'smooth'}); }
 }
 (function loop(){ paint(); requestAnimationFrame(loop); })();
 words.forEach(w=>w.e.onclick=()=>{v.currentTime=w.t; v.play()});
 // ---- record voice + play video together ----
 let rec,chunks=[],stream;
 async function start(){
  try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:true,channelCount:1}})}
  catch(e){$('st').textContent='Microphone not available: '+e.message+'. Open this page through http://localhost (make voice), not file://, and allow the microphone.';return}
  v.pause(); v.currentTime=0; v.controls=false; $('rec').disabled=true; $('list').scrollTop=0;
  for(const n of [3,2,1]){$('count').textContent=n; await new Promise(r=>setTimeout(r,1000))} $('count').textContent='';
  chunks=[]; rec=new MediaRecorder(stream); rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}; rec.onstop=save;
  rec.start(); await v.play(); $('stop').disabled=false; $('st').textContent='recording...';
 }
 function stop(){ if(rec&&rec.state!=='inactive'){rec.stop(); stream.getTracks().forEach(t=>t.stop()); v.pause(); $('stop').disabled=true;} }
 function save(){
  const ext=(rec.mimeType||'').includes('ogg')?'ogg':'webm', blob=new Blob(chunks,{type:rec.mimeType}), a=document.createElement('a');
  a.href=URL.createObjectURL(blob); a.download='voice.'+ext; a.click();
  $('st').textContent='saved voice.'+ext+' ('+Math.round(blob.size/1024)+' KB). Move it next to demo.mp4, then: node finish.mjs <this folder> --mux voice.'+ext;
  $('rec').disabled=false; v.controls=true;
 }
 v.onended=stop; $('rec').onclick=start; $('stop').onclick=stop;
</script>`;
}
