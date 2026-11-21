#!/usr/bin/env bash
# Checks every built resume PDF: one page, required facts, banned text, phone rules, links,
# section order. Exits non-zero on any failure.
set -uo pipefail
if ! command -v pdftotext >/dev/null || ! command -v typst >/dev/null; then
  exec nix shell nixpkgs#typst nixpkgs#poppler-utils -c "$0" "$@"
fi
cd "$(dirname "$0")"
PREFIX=${PREFIX:-Firstname_Lastname_Resume}   # output: ${PREFIX}_<Variant>.pdf

BANNED=(  # case-insensitive; fill per person: dropped jobs/projects, prize money, private names, false claims
        "lorem ipsum")
REQUIRED=(  # exact wordings every PDF must contain: email, key win, graduation dates
        "@")

shopt -s nullglob
pdfs=("${PREFIX}"_*.pdf)
if (( ${#pdfs[@]} == 0 )); then echo "FAIL no PDFs built"; exit 1; fi

status=0
for pdf in "${pdfs[@]}"; do
  v=${pdf#"${PREFIX}"_}; v=${v%.pdf}; v=${v,,}
  errs=()
  pages=$(pdfinfo "$pdf" | awk '/^Pages:/{print $2}')
  [[ $pages == 1 ]] || errs+=("pages=$pages")

  flat=$(pdftotext "$pdf" - | tr -s ' \n\t' ' ')
  for b in "${BANNED[@]}"; do
    grep -qiF -- "$b" <<<"$flat" && errs+=("banned:$b")
  done
  grep -qwF TEE <<<"$flat" && errs+=("banned:TEE")
  pdftotext -layout "$pdf" - | grep -i crown | grep -qiE 'founder|maintainer' && errs+=("crown-os-role")
  for r in "${REQUIRED[@]}"; do
    grep -qF -- "$r" <<<"$flat" || errs+=("missing:$r")
  done

  if [[ $v == public ]]; then
    grep -qF "${PHONE_DIGITS:-00000}" <<<"$flat" && errs+=("phone-in-public")
  else
    grep -qF "${PHONE_DIGITS:-00000}" <<<"$flat" || errs+=("phone-missing")
  fi

  links=$(pdfinfo -url "$pdf" 2>/dev/null | grep -c 'https\?:\|mailto:')
  (( links >= 5 )) || errs+=("links=$links")

  # Section headings must appear in the order the variant declares.
  titles=$(typst query --root . --input "variant=$v" src/resume.typ '<sections>' \
             --field value --one 2>/dev/null)
  if [[ -z $titles ]]; then
    errs+=("no-section-metadata")
  else
    bad=$(python3 -I -c '
import json, sys
titles, text = json.loads(sys.argv[1]), sys.argv[2]
pos = 0
for t in titles:
    i = text.find(t.upper(), pos)
    if i < 0:
        print(t); break
    pos = i + len(t)' "$titles" "$flat")
    [[ -n $bad ]] && errs+=("order:$bad")
  fi

  if (( ${#errs[@]} )); then echo "FAIL $pdf: ${errs[*]}"; status=1; else echo "PASS $pdf"; fi
done
exit $status
