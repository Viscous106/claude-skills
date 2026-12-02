#!/usr/bin/env node
// Records a scripted screen demo of a web app and writes outDir/raw.webm + outDir/timeline.json.
//
//   node record.mjs path/to/demo.config.mjs
//
// The config lists scenes; each scene has the narration that will be spoken over it. The recorder makes every scene at
// least as long as its narration takes to read (words / wpm), so the script always fits the picture, whether a
// human or a TTS voice reads it. See demo.config.example.mjs.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execSync } from "node:child_process";
import { createRequire } from "node:module";
import { pathToFileURL, fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const cfgPath = path.resolve(process.argv[2] ?? "");
if (!fs.existsSync(cfgPath)) { console.error("usage: node record.mjs <demo.config.mjs>"); process.exit(1); }
const cfg = (await import(pathToFileURL(cfgPath))).default;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const outDir = path.resolve(path.dirname(cfgPath), cfg.outDir ?? "out");
const rawDir = path.join(outDir, "raw");
const viewport = cfg.viewport ?? { width: 1280, height: 720 };
const wpm = cfg.wpm ?? 150;
fs.rmSync(rawDir, { recursive: true, force: true });
fs.mkdirSync(rawDir, { recursive: true });

// --- find Playwright (any node_modules that has it) -------------------------------------------------------------
function loadChromium() {
  const dirs = [process.env.PLAYWRIGHT_DIR, cfg.playwrightDir];
  const npx = path.join(os.homedir(), ".npm", "_npx");
  if (fs.existsSync(npx)) for (const d of fs.readdirSync(npx)) dirs.push(path.join(npx, d, "node_modules"));
  for (const d of dirs.filter(Boolean)) {
    try { return createRequire(path.join(d, "x.js"))("playwright-core").chromium; } catch { /* try next */ }
  }
  throw new Error("playwright-core not found. Set PLAYWRIGHT_DIR=/path/to/node_modules (or `npx playwright --version` once to cache it).");
}
const chromium = loadChromium();

const env = (await cfg.setup?.({ outDir, root: path.dirname(cfgPath) })) ?? {};
const base = env.base ?? cfg.base;
let browser, context, page;
const timeline = [];
let t0 = 0;
const now = () => (Date.now() - t0) / 1000;

try {
  const launchOpts = { headless: true, args: ["--no-sandbox", "--disable-gpu"], executablePath: process.env.CHROME || undefined };
  try { browser = await chromium.launch(launchOpts); }
  catch (e) {
    // The Playwright package and the downloaded browser build can disagree (e.g. wants 1244, only 1248 installed).
    // Fall back to any Chromium that is already in the Playwright cache.
    // Prefer a system Chrome/Chromium (works on NixOS, where Playwright's generic binary lacks shared libraries).
    const onPath = ["google-chrome-stable", "google-chrome", "chromium", "chromium-browser"].map((b) => {
      try { return execSync(`command -v ${b}`, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { return ""; }
    }).filter(Boolean);
    const cache = path.join(os.homedir(), ".cache", "ms-playwright");
    const found = fs.existsSync(cache) ? fs.readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse() : [];
    const cached = found.map((d) => path.join(cache, d, "chrome-linux64", "chrome")).filter((p) => fs.existsSync(p));
    let lastErr = e;
    for (const exe of [...onPath, ...cached]) {
      try { browser = await chromium.launch({ ...launchOpts, executablePath: exe }); console.log("using fallback browser", exe); break; }
      catch (err) { lastErr = err; }
    }
    if (!browser) throw lastErr;
  }
  context = await browser.newContext({ viewport, recordVideo: { dir: rawDir, size: viewport } });
  await context.addInitScript(`window.__fxAccent = ${JSON.stringify(cfg.accent ?? "#0d6efd")};`);
  await context.addInitScript({ path: path.join(HERE, "fx.js") });
  page = await context.newPage();
  t0 = Date.now();
  page.on("dialog", (d) => d.accept());           // confirm()/alert() are accepted so the flow never stalls
  page.on("pageerror", (e) => console.error("  [page error]", e.message));

  const ev = (fn, arg) => page.evaluate(fn, arg);
  const h = {
    page, base, env, sleep, data: {},
    loc: (t) => (typeof t === "string" ? page.locator(t) : t),
    async open(url = base) { await page.goto(url); await sleep(900); },
    async go(hash) { await ev((x) => { location.hash = x; }, hash); await sleep(1000); },
    /** Glide the on-screen cursor onto an element (scrolls it into view first). Returns its centre. */
    async glide(t) {
      const l = h.loc(t).first();
      await l.waitFor({ state: "visible", timeout: 8000 });
      await l.scrollIntoViewIfNeeded();
      const b = await l.boundingBox();
      const x = b.x + Math.min(b.width / 2, 120), y = b.y + Math.min(b.height / 2, 24);
      await ev(([a, c]) => window.__fx.cursor(a, c), [x, y]);
      await sleep(800);
      return { x, y, box: b, l };
    },
    async click(t, { pause = 400 } = {}) {
      const { x, y, l } = await h.glide(t);
      await ev(([a, c]) => window.__fx.ripple(a, c), [x, y]);
      await l.click();
      await sleep(pause);
    },
    async type(t, text, { delay = 65 } = {}) {
      const { l } = await h.glide(t);
      await l.click();
      await l.fill("");
      await l.pressSequentially(text, { delay });
      await sleep(250);
    },
    /** Set a value instantly (date / time / number inputs where key presses do not work well). */
    async fill(t, value) { const { l } = await h.glide(t); await l.fill(String(value)); await sleep(350); },
    /** Click a sidebar link by its exact text. */
    nav: (label) => h.click(`.sidebar a.list-group-item:text-is("${label}")`),
    /** A table row containing some text. */
    row: (text) => page.locator("tbody tr", { hasText: text }).first(),
    async select(t, label) { const { l } = await h.glide(t); await l.selectOption({ label }); await sleep(500); },
    /** Pulse a yellow frame around an element. */
    async spot(t, ms = 3000) {
      const { box } = await h.glide(t);
      await ev(([x, y, w, hh, m]) => window.__fx.spot(x, y, w, hh, m), [box.x, box.y, box.width, box.height, ms]);
    },
    async card(html, opts) { await ev(([a, o]) => window.__fx.card(a, o), [html, opts]); await sleep(700); },
    async cardOff() { await ev(() => window.__fx.cardOff()); await sleep(700); },
    async caption(text) { await ev((x) => window.__fx.caption(x), text); },
    async role(text, color) { await ev(([x, c]) => window.__fx.role(x, c), [text, color]); },
    async docOff() { await ev(() => window.__fx.docOff()); },
    async scroll(px) { await page.mouse.wheel(0, px); await sleep(700); },
    hold: (sec) => sleep(sec * 1000),
    async shot(name) { await page.screenshot({ path: path.join(outDir, name) }); },
  };

  await h.open();
  await ev(() => window.__fx.cursor(640, 360, 10));
  const scenes = cfg.scenes.filter((s) => !process.env.ONLY || process.env.ONLY.split(",").includes(s.id));
  for (const sc of scenes) {
    const start = now();
    const nWords = (sc.narration ?? "").trim().split(/\s+/).filter(Boolean).length;
    const minLen = nWords / (wpm / 60) + (cfg.padding ?? 1.2);
    await h.caption(cfg.captions === false ? "" : sc.caption ?? sc.title ?? "");
    console.log(`> ${sc.id}  (${nWords} words, min ${minLen.toFixed(1)}s)`);
    try { await sc.run?.(h); }
    catch (e) { await h.shot(`FAILED-${sc.id}.png`).catch(() => {}); console.error(`scene ${sc.id} failed: ${e.message}`); throw e; }
    const spent = now() - start;
    if (spent < minLen) await sleep((minLen - spent) * 1000);
    timeline.push({ id: sc.id, title: sc.title ?? sc.id, start, end: now(), narration: sc.narration ?? "" });
  }
  await sleep(1200);
} finally {
  const total = t0 ? now() : 0;
  if (context) await context.close();                 // finalises the video file
  if (browser) await browser.close();
  await cfg.teardown?.(env);
  await env.teardown?.();
  const vids = fs.existsSync(rawDir) ? fs.readdirSync(rawDir).filter((f) => f.endsWith(".webm")) : [];
  if (vids[0]) fs.renameSync(path.join(rawDir, vids[0]), path.join(outDir, "raw.webm"));
  fs.writeFileSync(path.join(outDir, "timeline.json"), JSON.stringify({ total, wpm, viewport, scenes: timeline }, null, 2));
  console.log(`recorded ${total.toFixed(1)}s, ${timeline.length} scenes -> ${outDir}`);
}
