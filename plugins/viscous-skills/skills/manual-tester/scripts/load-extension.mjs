// Load an unpacked extension into a running Chrome over its CDP port (no dependencies, needs Node 22+).
// usage: node load-extension.mjs <port> <extension-dir>
//
// Chrome 152 ignores --load-extension, but Extensions.loadUnpacked works on the browser websocket when Chrome was
// started with --enable-unsafe-extension-debugging (launch-chrome.sh does that).
const [port, dir] = process.argv.slice(2);
if (!port || !dir) { console.error("usage: node load-extension.mjs <port> <extension-dir>"); process.exit(64); }

const { webSocketDebuggerUrl } = await (await fetch(`http://localhost:${port}/json/version`)).json();
const ws = new WebSocket(webSocketDebuggerUrl);
const timer = setTimeout(() => { console.error("timed out loading extension"); process.exit(1); }, 15000);

ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: "Extensions.loadUnpacked", params: { path: dir } }));
ws.onmessage = (m) => {
  const r = JSON.parse(m.data);
  if (r.id !== 1) return;
  clearTimeout(timer);
  if (r.error) { console.error("loadUnpacked failed:", r.error.message); process.exit(1); }
  console.log("extension loaded:", r.result.id);
  ws.close();
};
ws.onerror = () => { console.error("could not reach Chrome's websocket"); process.exit(1); };
