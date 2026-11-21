---
name: github-profile-readme
description: Use when the user wants their GitHub profile README (the <username>/<username> repo) created, refreshed or fixed — new achievements, projects, merged PRs, broken stats widgets, outdated links — or wants it to match an updated resume or portfolio.
---

# github-profile-readme: a profile that says what you've done, and whose widgets load

A profile README is read in about ten seconds. It should answer three questions, in this order:
- What are you building?
- What have you shipped that others can check?
- How do I reach you?

The stats widgets are decoration. Decoration that 404s looks worse than none.

## 1. Gather

- **The current README**, and the facts source if one exists: a resume fact file (see `resume-maker`) or the portfolio.
  The README must agree with it: same email, roles and wording for wins.
- **Merged PRs outside the user's own repos:**
  `curl -s 'https://api.github.com/search/issues?q=author:<user>+type:pr+is:merged&per_page=100'`.
  If `gh` can't read its config in the sandbox, the public API needs no auth.
- **The user's orgs and repos:** `api.github.com/orgs/<org>/repos`, `users/<user>/repos?sort=pushed`.
- **The user's role in each org.** Check commits before calling anyone a founder or maintainer.

## 2. Structure (keep the user's existing visual style)

1. **Header and typing SVG.** Use 4–5 short lines: role @ project, the best win, the strongest OSS credential, study, one personal line.
2. **Badges:**
   - Portfolio
   - Resume: link the *public, phone-less* PDF
   - LinkedIn
   - Email: shields logo must match the provider (`protonmail`, `gmail`)
   - Socials
3. **About Me.** 4–6 bullets, facts only.
4. **What I'm Building.** The one main project: a one-line pitch, what it does in 2–3 sentences, links to the site, paper and repos.
5. **Open Source.** A table of merged PRs: project (foundation, language) | PR link | what it did in one line.
6. **Other Projects.** 3–5 lines, each linked.
7. **Tech stack:** `skillicons.dev/icons?i=...&perline=9`. Only languages and tools actually used.
8. **Analytics / snake.** Keep whatever the user already has if it works.

## 3. Healthy widget services (late 2026)

- **Profile cards:** `github-profile-summary-cards.vercel.app/api/cards/{profile-details,stats,productive-time,most-commit-language,repos-per-language}?username=<u>&theme=tokyonight`.
  Add `&v=N` and bump N to bust GitHub's camo cache.
- **Streak:** `streak-stats.demolab.com/?user=<u>&theme=tokyonight&hide_border=true`
- **Typing:** `readme-typing-svg.herokuapp.com/?lines=...`. URL-encode `+`, `@`, `—`, `·`.
- **Snake:** `Platane/snk/svg-only@v3` in a workflow that pushes to an `output` branch.
- **Avoid:** `github-readme-stats.vercel.app`. It is rate-limited and often blank on the shared instance.

## 4. Verify before handing over

```sh
grep -niE '<banned terms, old email, phone digits>' README.md          # expect no output
grep -ohE 'https://[^ )"<>]+' README.md | sed 's/&amp;/\&/g' | sort -u | while read u; do
  echo "$(curl -s -o /dev/null -w '%{http_code}' -L --max-time 25 "$u") $u"; done | grep -v '^200'
curl -s 'https://skillicons.dev/icons?i=<list>' | grep -o '<svg' | wc -l   # = icon count + 1
```

- LinkedIn and Instagram answer 999 or 429 to scripts. That's expected, not broken.
- skillicons returns 200 even when it drops an unknown slug, so count the `<svg`s.
- Never put a phone number in the README.

## 5. Hand over

The profile repo is public, and pushing to it changes the profile immediately. Follow the user's git rules. If they
run git writes themselves, print one commit per concern (README, resume.md, workflow) plus the push.
