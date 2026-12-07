#!/usr/bin/env node
// Tiny local web server for read-along.html:  node serve.mjs <outDir> [port]
// Why not `python3 -m http.server`? It has no byte-range support, so the browser cannot seek in demo.mp4 (clicking a word
// or scrubbing the video would fail). Bound to 127.0.0.1 only; browsers allow the microphone on http://localhost.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const dir = path.resolve(process.argv[2] ?? ".");
const port = Number(process.argv[3] ?? 8765);
const types = { ".html": "text/html; charset=utf-8", ".mp4": "video/mp4", ".webm": "video/webm", ".json": "application/json",
  ".md": "text/markdown; charset=utf-8", ".txt": "text/plain; charset=utf-8" };

http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  if (p === "/") p = "/read-along.html";
  const file = path.join(dir, p);
  if (!file.startsWith(dir + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end("not found"); }
  const size = fs.statSync(file).size, type = types[path.extname(file)] ?? "application/octet-stream";
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range ?? "");
  if (m) {
    let start = m[1] ? Number(m[1]) : 0, end = m[2] ? Number(m[2]) : size - 1;
    if (!m[1] && m[2]) { start = Math.max(0, size - Number(m[2])); end = size - 1; }     // suffix range: last N bytes
    end = Math.min(end, size - 1);
    if (start > end) { res.writeHead(416, { "Content-Range": `bytes */${size}` }); return res.end(); }
    res.writeHead(206, { "Content-Type": type, "Accept-Ranges": "bytes", "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": end - start + 1 });
    fs.createReadStream(file, { start, end }).pipe(res);
  } else {
    res.writeHead(200, { "Content-Type": type, "Accept-Ranges": "bytes", "Content-Length": size });
    fs.createReadStream(file).pipe(res);
  }
}).listen(port, "127.0.0.1", () => console.log(`Open http://localhost:${port}/read-along.html   (Ctrl+C to stop)`));
