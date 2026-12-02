// Minimal example. Copy next to your project (e.g. docs/demo/demo.config.mjs) and adapt.
//   node scripts/record.mjs docs/demo/demo.config.mjs && node scripts/finish.mjs docs/demo/out
import { spawn } from "node:child_process";

export default {
  outDir: "out",                       // relative to this file
  viewport: { width: 1280, height: 720 },
  wpm: 135,                            // narration pace used to size every scene
  accent: "#0d6efd",

  // Start whatever the app needs on a throwaway database and return its URL (+ a teardown).
  async setup() {
    const server = spawn("python", ["-m", "http.server", "5999"], { stdio: "ignore" });
    await new Promise((r) => setTimeout(r, 800));
    return { base: "http://127.0.0.1:5999", teardown: () => server.kill() };
  },

  scenes: [
    {
      id: "intro", title: "Hello",
      narration: "Hi, I'm <name>. This is <project>, and here is what it does in one sentence.",
      async run(h) {
        await h.card("<h1>My Project</h1><h2>one-line pitch</h2><p>Your name</p>");
      },
    },
    {
      id: "feature", title: "The main feature",
      narration: "First I open the page, search for something, and open the first result, which shows the detail view.",
      async run(h) {
        await h.cardOff();
        await h.type("input[type=search]", "example");
        await h.click("button:text-is('Search')");
        await h.hold(1.5);
      },
    },
  ],
};
