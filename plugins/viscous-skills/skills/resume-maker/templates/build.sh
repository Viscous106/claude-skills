#!/usr/bin/env bash
# Builds resume PDFs. Usage: ./build.sh [variant...]   (default: every file in src/variants)
set -euo pipefail
if ! command -v typst >/dev/null; then
  exec nix shell nixpkgs#typst nixpkgs#poppler-utils -c "$0" "$@"
fi
cd "$(dirname "$0")"
PREFIX=${PREFIX:-Firstname_Lastname_Resume}   # output: ${PREFIX}_<Variant>.pdf

variants=("$@")
if (( ${#variants[@]} == 0 )); then
  for f in src/variants/*.yaml; do variants+=("$(basename "$f" .yaml)"); done
fi

for v in "${variants[@]}"; do
  out="${PREFIX}_${v^}.pdf"
  [[ $v == sde || $v == fde ]] && out="${PREFIX}_${v^^}.pdf"
  typst compile --root . --input "variant=$v" src/resume.typ "$out"
  echo "built $out"
done
