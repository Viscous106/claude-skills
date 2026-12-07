---
name: manual-tester
description: Use when the user asks you to manually test, QA, click through or smoke-test a website or web app in a real browser (e.g. "test mergit.site", "go through every page", "check if everything works") and to keep track of what is broken. Drives a visible Chrome with Playwright on Hyprland workspace 5 so it never disturbs the user, asks the user for help only where a human is needed (login, OAuth, email codes, wallets), and writes a fix-ready issue tracker with evidence, debug detail and a suspected cause.
---

# manual-tester: test like a person, track like an engineer

The goal is two things: exercise the product the way a user would, and leave behind a tracker good enough that someone
(or a later session) can fix every problem **without re-running the test**.

## Rules

1. **Isolation.** All test browsers open on **Hyprland workspace 5**, silently. Never switch the user's workspace, never
   move, focus or close windows you did not create. **Ask which Chrome profile to use** (Setup step 1) and use exactly
   the one the user names. Real profiles are only ever opened as a copy, never in place.
2. **Track as you go.** Update the tracker the moment something fails, not at the end. Every issue needs the debug
   detail and a reason (see Tracker).
3. **Ask for help at human-only steps**, using `AskUserQuestion` or a plain message: logins, OAuth consent, email or SMS
   codes, captchas, wallet popups, payments. Say exactly what you need and what you will do after. Do not guess
   credentials, read secrets from disk, or work around auth.
4. **Never assert what you did not observe.** If a check was skipped or was inconclusive, record it as such.
5. **No fixes during the run** unless the user asks. Test, record, move on. Fixing comes after.
6. **Git is read-only** for you (user's global rule). Print commands for the user to run.
7. **Passive only on security.** Observe headers, cookies, bundles and error bodies on the user's own site. Do not
   brute-force, fuzz auth, hammer endpoints, test other people's accounts, or send payloads beyond harmless text. The
   only email you request a code for is one the user gave you; never type a code the user did not give you.
8. **Reproduce before you log.** Re-run a failure once (ideally fresh state) and record how often it happened (3/3, 1/3).
   If you cannot repeat it, log it as `flaky` with what you saw, not as a confirmed bug.
9. **Name the oracle.** Every issue says which expectation it violates (UI copy, docs, the demo, the PRD or paper, a
   standard, consistency with another screen). "Looks wrong" is not an issue.
10. **Do not trust a green status.** A 200 and no console errors say nothing about whether the page is right. Look at the
    screenshot or accessibility snapshot of every page you claim passed.

## Setup

### 1. Ask which profile, then launch Chrome on workspace 5

**Always ask the user which Chrome profile to open before launching**, unless they already named one in the request.
Get the real list with `scripts/launch-chrome.sh --list` (sandbox is fine for this; it only reads
`~/.config/google-chrome/Local State`) and ask with `AskUserQuestion`. Show the same name the Chrome profile picker
shows, plus the email, because two profiles can share a name (e.g. two "YASH VIRULKAR"). Always include a
"Throwaway (clean, signed out)" option. `AskUserQuestion` takes at most 4 options, so if there are more profiles, put the
likeliest ones first and let "Other" take the rest. As of 2026-12-07 the profiles are:

| dir | picker shows | email |
|---|---|---|
| Default | YASH VIRULKAR (label "YASH") | virulkaryashed@gmail.com |
| Profile 1 | Yash Virulkar (sst.scaler.com) | yash.25bcs10613@sst.scaler.com |
| Profile 5 | YASH VIRULKAR (ds.study.iitm.ac.in) | 24f3003335@ds.study.iitm.ac.in |
| Profile 6 | Kartik Gupta (sst.scaler.com) | kartik.25bcs10035@sst.scaler.com |
| Profile 7 | OPEN SOURCE (sst.scaler.com) | os_club@sst.scaler.com |

Re-run `--list` rather than trusting this table; profiles get added. If the user's answer matches more than one profile
the script prints the candidates and exits 3: ask again with those, never guess.

Then run `scripts/launch-chrome.sh <start-url> --profile "<answer>"` (omit `--profile` for the throwaway one). It starts
a visible Chrome with a CDP port on workspace 5 and prints the CDP URL. `--port N` picks the port and `--refresh`
re-copies the profile from the real one. Details it relies on (all verified on this machine):

- **A real profile is opened as a copy.** Chrome 136+ ignores `--remote-debugging-port` on its default data dir
  (`~/.config/google-chrome`), so Playwright cannot attach to the real profile in place. The script copies the chosen
  profile (cookies, logins, extensions; caches skipped) to `~/.cache/manual-tester/chrome/<dir>/` and launches that with
  `--profile-directory=<dir> --disable-sync`. Tell the user this once: the test browser is signed in as them but it is a
  snapshot, so logins done inside it do not reach their real Chrome, and a session that expired since the copy needs a
  login by hand or `--refresh`. The real profile is only read. Sync is off so test activity never reaches the account.
- **Every tab in the test Chrome sits in a tab group named "AI"** (purple), so the user can tell which tabs Claude is
  using. Chrome only exposes tab groups to extensions, so `launch-chrome.sh` loads `scripts/ai-tabs-extension/` over CDP
  (`load-extension.mjs`; Chrome 152 ignores `--load-extension`, `--enable-unsafe-extension-debugging` makes the CDP load
  work). It groups the existing tab and every tab opened later, including `ctx.newPage()`. Never ungroup, rename or move
  tabs out of it, and do not open tabs in the user's own Chrome. If the launcher prints "AI tab group not active", tell
  the user.
- The copy is reused on later runs (a manual login survives); a stale or logged-out copy is fixed with `--refresh`.
- Work as that profile's account carefully: it is the user's real identity (their college, club or Google account). Rule 7
  and the "clicking everything safely" rules matter more here: no purchases, no posting, no deleting, no sending.

- Hyprland here uses the **Lua dispatcher**; the old `[workspace 5 silent]` rule syntax is rejected. The working form is
  `hyprctl dispatch 'hl.dsp.exec_cmd("<cmd>", { workspace = "5 silent" })'`.
- `HYPRLAND_INSTANCE_SIGNATURE` is not set inside the tool shell; derive it with `ls $XDG_RUNTIME_DIR/hypr | head -1`.
- Verify placement with `hyprctl clients -j` (class `google-chrome`, workspace id 5). Do not assume.

### 2. Sandbox

Chrome cannot start inside the Bash sandbox (`socket() ... Operation not permitted`, no Wayland access), so these
commands need `dangerouslyDisableSandbox: true`. That is expected and covered by the task: use it **only** for the
launch and the Playwright scripts, run everything else sandboxed, and tell the user once why. Without the sandbox the
network is open, so keep every script pointed at the target site only.

### 3. Drive it with Playwright

Use `playwright-core` from the project's `node_modules` (find with `find . -name playwright-core -maxdepth 4`) and
attach with `chromium.connectOverCDP("http://localhost:<port>")`. Reusing one browser across scripts is what lets the
user log in once by hand and have you continue in the same session. Scripts live in the scratchpad, not the project.

Run headed with `slowMo` ~100 ms so the user can watch. Reuse one profile copy (the script keeps it under
`~/.cache/manual-tester/chrome/`) so a login done once by hand survives relaunches. `playwright-cli` is an optional extra (annotate-on-page feedback, video
chapters) and may not be installed: check `which playwright-cli` and fall back to `playwright-core` scripts.

### Gotchas seen in real runs

- **`page.screenshot()` can hang for 30 s** in a *fresh* throwaway Chrome on the unseen workspace (the log stops after
  "fonts loaded"); the long-lived Chrome never did it. Cause not found; passing Chrome's occlusion/backgrounding flags did
  **not** fix it. Make screenshots non-blocking and keep going: `page.screenshot({ path, animations: "disabled", timeout:
  8000 })` inside try/catch, and record the failures. Never let a screenshot abort the session that collects findings.
- **`ctx.newPage()` over CDP opens a background tab** (rendering is paused there). Use `ctx.pages()[0]` and
  `bringToFront()` (this only focuses a tab inside the test Chrome, not the user's window).
- **Browser validation bubbles are invisible to DOM scans.** For `type=email`/`required` fields check
  `input.checkValidity()`, `validationMessage` and that no request was sent, instead of searching for error elements.
- **UI labels change with state** ("Sign in with GitHub" becomes "Sign up with GitHub" in the Create-account tab, controls
  can change role between releases). Match by role-agnostic text, and when "an element is missing" first check that the
  page is in the state you think it is before logging a bug.
- **Read a value only after the UI is done changing it** (a sign-out that clears storage after a 1.7 s animation looked
  like "storage not cleared"). Wait for the UI to settle, then measure.
- **The site can be redeployed under you.** Record the script bundle hash (`/assets/index-*.js`) in each session.

## How to run it: charters, not a flat checklist

Work in short, named **sessions**, each with a charter: *Explore `<area>` with `<technique/data>` to discover `<risk>`*.
Plan the charters up front from the **SFDIPOT** checklist (Structure, Function, Data, Interfaces, Platform, Operations,
Time) so coverage is deliberate, tell the user the list, then run them one at a time. Per session:

1. Announce the charter. Start a Playwright **trace** for it (`ctx.tracing.start`) so any failure can be replayed.
2. Test, mixing happy path, edge data, and **fault injection** (offline, injected 500/401, slow API, double submit,
   reload mid-flow, two tabs; recipes in [reference.md](reference.md)).
3. Log issues immediately; stop the trace into `evidence/<session>.trace.zip`.
4. Close with the short **PROOF** debrief (Past, Results, Obstacles, Outlook, Feelings) in the tracker. "It felt
   confusing" is a valid `ux` finding even with no error.
5. Leftover ideas become new charters, not scope creep inside the current one.

Read [reference.md](reference.md) before planning: SFDIPOT, oracles (HICCUPPS), fault-injection recipes, issue taxonomy,
passive security checks and the evidence/post-mortem commands (`npx playwright trace ...`).

## Baseline coverage (adapt to the product)

Whatever the charters, make sure these have been covered by the end, announcing each area before you start it:

1. **Every route** (from the router source or sitemap): status, `<title>`, an `h1`, no blank screen, no uncaught error.
   Also an unknown URL, and a deep link opened cold (refresh on a nested route).
2. **Console and network on every page**: `console.error/warning`, `pageerror`, failed requests, any HTTP >= 400.
   Separate expected noise (e.g. 401 while signed out) from real faults, but record both.
3. **Every link and button**: where does it go, does it work, are in-page `#anchors` real, do external links resolve.
4. **Forms**: empty submit, invalid input, valid input, double-click submit, error and success states.
5. **Auth** (with the user): each sign-in method, wrong or expired code, sign-out, session persistence on reload,
   protected routes while signed out.
6. **Core flows** end to end, then repeat once with bad input or a mid-flow reload.
7. **Responsive**: 390, 768, 1024, 1440. Look for horizontal scroll (`scrollWidth > clientWidth`), clipped or
   overlapping content, unreachable nav.
8. **Theme and state**: dark mode toggle, persistence after reload, no flash of wrong theme.
9. **Media**: video and images load, play, have alt text.
10. **Quick a11y**: keyboard tab order reaches the main actions, visible focus, labels on icon buttons, Escape closes
    dialogs, focus returns after a dialog, headings in order.
11. **First-run vs returning user**: a fresh account, then the same account after reload, sign-out and sign-in. State that
    lives only in memory shows up here.
12. **Claims vs reality**: every promise in UI copy, marketing and docs ("start free", "no wallet needed", "nothing is
    paid until you approve") gets tried and confirmed or logged as `content`.
13. **Passive security** (see rule 7 and reference.md section 6): headers, cookie flags, what sits in localStorage,
    secrets in the bundle or errors, protected routes when signed out.

## Clicking everything safely (hard-won rule 11)

When sweeping "every button and link", **never pick controls by index/position**. Opening a menu, dialog or accordion
inserts elements and shifts every later index, so a blind `nth(i)` click lands on something else: in a real run this
clicked **Sign out** and then **Sign in with Google**, ending the session and leaving the site. Instead:

1. List controls first (dry run: label, role, href) and decide the skip-list by reading it.
2. Re-find each control **by role and accessible name** immediately before clicking, and skip by the *element's own*
   name (sign out, delete, approve, pay, connect, redeem, submit, close/cancel plan, anything destructive or
   state-changing).
3. Treat menus as their own mini-test: open, list items, Escape. Never click an item inside a menu you did not mean to.
4. After every click assert you are still on the same origin and still signed in (`/v0/auth/me` is 200); if not, stop
   the sweep and report, do not keep clicking.
5. Compare toast text before vs after the click (toasts linger ~3 s and will otherwise be attributed to the next
   control), and record theme toggles by checking `data-theme`, not "visible effect".

Take a screenshot of every page and of every failure. Read the screenshots; do not assume a 200 means it looks right.

## Tracker

Keep **one file**, created at the start, in the project under `testing/<target>-<YYYY-MM-DD>/ISSUES.md`, with screenshots
and logs in `testing/<target>-<YYYY-MM-DD>/evidence/`. (Create the directory; tell the user it is untracked so they can
commit it.) Update it after every finding.

```markdown
# <target> test run, <date>
Env: <url>, Chrome <version>, viewport(s), signed in as <role or "signed out">
Scope tested / not yet tested: <lists>

## Issues
### ISS-001 [High|Med|Low] <short title>  (status: open)   tags: functional|ux|content|visual|a11y|performance|console/network|security-passive|data|compat|flaky
- **Where:** <route>, <component or file if known>
- **Found in session:** S-03 (<charter>)   **Frequency:** 3/3   **Affects:** <who / which state, e.g. new accounts only>
- **Steps to reproduce:** 1. ... 2. ... 3. ... (start state: signed out / fresh account / viewport)
- **Expected:** ...   **Oracle:** <which expectation: UI copy "...", PRD/paper section, demo behaviour, standard>
- **Actual:** ...
- **Impact / workaround:** <what the user loses; how to get around it, or "none">
- **Debug detail:** <exact console error, failing request URL + status + response body snippet, DOM/selector
  observed, viewport, timestamp>
- **Evidence:** evidence/ISS-001.png, evidence/ISS-001.log
- **Suspected cause:** <your reasoning, with file:line when you checked the source. Mark as "hypothesis" unless
  verified>
- **Suggested fix:** <one or two lines>
- **How to verify the fix:** <the exact steps/assertion that proves it is fixed; ideally a Playwright snippet or e2e
  test name that would have caught it>
- **Needs user input:** <anything blocking a fix, or "no">

## Sessions
(one PROOF block per charter, see reference.md section 7)

## Passed
- <check>: <what was observed>

## Skipped / inconclusive
- <check>: <why>

## Questions for the user
```

Severity: **High** = blocks a core flow, loses data or money, security issue. **Med** = feature broken or wrong with a
workaround. **Low** = cosmetic, noisy, or edge-case.

An issue without steps, evidence and a reason is not finished. If you could not find the cause, say so and list what you
ruled out, so the fixer does not repeat it.

## Finishing

1. Close the browser you launched: `kill` the pid `launch-chrome.sh` printed, and nothing else. Do not `pkill -f` or
   `pgrep -f | xargs kill` from a Bash call: the pattern matches the tool's own shell command line and kills it (exit
   144) before it kills Chrome. If you must search by pattern, use `ps -eo pid,args | grep "[p]attern"`. Then confirm with `hyprctl clients -j` that nothing of yours is
   left on workspace 5.
2. Print a summary: counts by severity (excluding `Check`/`flaky`), the top issues in priority order, coverage by
   SFDIPOT dimension (what was and was not touched), what was skipped and why, and a **fix order** that groups issues by
   shared cause (one change that closes several). Offer to turn the "How to verify the fix" lines into e2e tests.
3. Print the git commands for the user to commit `testing/` if they want it kept. Do not run them.
