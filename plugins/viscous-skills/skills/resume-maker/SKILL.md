---
name: resume-maker
description: Use when the user wants a resume or CV written, updated, tailored to a role (general, SDE, Web3, FDE/forward-deployed, founder/eng-lead, etc.), or turned into several targeted variants, or when their resume, portfolio and GitHub profile have drifted out of sync. Builds one-page ATS-friendly PDFs from a single fact file with Typst and verifies them with a check script.
---

# resume-maker: one fact file, many targeted one-page resumes

A resume set fails in three ways: facts drift between copies, claims creep past the truth, and a
"one-page" PDF quietly spills to page two. This skill prevents all three. Every fact lives in one
YAML file. Each variant is a small config. A check script reads the rendered PDFs and fails the build.

Templates are in `templates/`:
- `resume.typ`
- `build.sh`
- `check.sh`
- `variant.example.yaml`

A worked instance is in `~/Downloads/Imp/Resume/` (Yash's own set). Read its `src/data.yaml` for the shape.

## 1. Gather before writing

Read everything first:
- the old resumes (the Read tool handles PDFs)
- the GitHub profile, merged PRs (`api.github.com/search/issues?q=author:X+type:pr+is:merged`) and org repos
- the portfolio site and any project sites

Then ask only what those can't answer, a few questions at a time:
- **Which variants, and what each is for.** What should lead on each?
- **Role and title on each project.** Founder or contributor? Never upgrade a role. Check commit history when unsure.
- **Exact wording for wins.** "2nd place" vs a sponsor track. Use what the user says, verbatim.
- **What is deployed where.** Testnet vs mainnet, live vs invite-only, user counts.
- **What to leave out.** Jobs they don't want shown, prize money, co-founder names, side projects to drop.
- **Contact details**, and which of them may appear in anything public.

Look for contradictions between the user's account and their public pages (e.g. a research site saying
"pre-implementation"). Raise each one before it goes on a resume.

## 2. Write the fact ledger as `src/data.yaml`

- Sections: `contact`, `experience`, `oss`, `leadership`, `projects`, `skills`, `education`, `certifications`.
- Every bullet is `{id, text, tags[], bold?, pr?, url?}`. Tags name the variants that want it.
- Dates, numbers and PR ids live only here. Variants may reword a bullet (`override`) but never change a fact.
- Separate **built** from **roadmap**. A paper or PRD feature is not a shipped feature.
- **Bullet style:** start with a strong past-tense verb, say what was done and why it mattered, one line if
  possible, two at most. No invented metrics or filler ("out of a full field of teams").

## 3. One YAML per variant in `src/variants/`

- `tag`: the default bullet filter.
- `headline`, `summary`: 3–4 lines, written for that role.
- `sections`: the order. The variant's strongest evidence goes first: OSS for SDE, the product for Founder/FDE,
  the on-chain work for Web3.
- `include`: which entries appear.
- `bullets`: an explicit bullet list per entry.
- `skills_order`, `phone` (false for the public copy).

Always build a **Public** copy without the phone number for portfolios and READMEs.

## 4. Build and check

```sh
export PREFIX=Firstname_Lastname_Resume PHONE_DIGITS=98765   # or hard-code them in the copied scripts
./build.sh && ./check.sh      # both re-exec under `nix shell nixpkgs#typst nixpkgs#poppler-utils` if needed
```

Copy `templates/` into the resume folder: `resume.typ` → `src/`, the scripts → the root, and
`variant.example.yaml` → `src/variants/general.yaml`.

Edit `check.sh`'s `BANNED` and `REQUIRED` arrays for this person:
- `BANNED`: things that must never appear.
- `REQUIRED`: exact wordings that must appear.

It enforces:
- exactly one page
- required and banned text
- phone present except in Public
- at least 5 clickable links
- section order, read from the template's `<sections>` metadata

The template also refuses to build if an included entry has no bullets for the variant.

**Then look at every page.** Render with `typst compile --format png --ppi 80 ...` and Read the images:
- no bare entries
- no orphan words on a wrapped line
- at most ~15% empty space at the bottom

To fit one page, trim words before shrinking type. The usual wins:
- shorten the summary
- drop the per-item "(merged)"
- merge a headline bullet into its description
- shorten a link label

## 5. Propagate

Bring every public surface in line with the General/Public resume:
- the GitHub profile README (see the `github-profile-readme` skill)
- the `resume.md` in the profile repo
- the portfolio's content and downloadable PDF
- paste-ready GitHub bio (≤160 chars), LinkedIn headline (≤220) and About

Run the banned-text grep on each, and run the portfolio's own tests and build.

## Rules

- Never claim a title, deployment or number the user didn't give you or you didn't verify.
- Never put the phone number in a public repo or on a public site.
- Keep the user's git rules. If they run git writes themselves, print the commands instead.
