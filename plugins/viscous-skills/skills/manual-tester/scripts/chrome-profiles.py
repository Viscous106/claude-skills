#!/usr/bin/env python3
"""List and resolve the user's real Chrome profiles (read-only on ~/.config/google-chrome).

  chrome-profiles.py list                 one line per profile: <dir> | <picker name> | <label> | <email>
  chrome-profiles.py resolve <query>      print the profile dir name (e.g. "Profile 1") matching <query>

<query> is matched, case-insensitive, against the directory name, the name shown on the profile picker, the Google
account name, the email and the domain. Exits 3 if nothing or more than one profile matches (candidates on stderr).
"""
import json
import os
import sys

ROOT = os.path.expanduser(os.environ.get("CHROME_USER_DATA", "~/.config/google-chrome"))


def profiles():
    with open(os.path.join(ROOT, "Local State")) as f:
        cache = json.load(f)["profile"]["info_cache"]
    out = []
    for d, v in cache.items():
        out.append({
            "dir": d,
            "name": v.get("gaia_name") or v.get("name") or d,   # big name on the picker card
            "label": v.get("hosted_domain") if v.get("hosted_domain", "NO_HOSTED_DOMAIN") != "NO_HOSTED_DOMAIN"
            else v.get("name", ""),                              # small heading on the picker card
            "email": v.get("user_name", ""),
        })
    return sorted(out, key=lambda p: p["dir"])


def main():
    if len(sys.argv) < 2 or sys.argv[1] not in ("list", "resolve"):
        sys.exit(__doc__)
    ps = profiles()
    if sys.argv[1] == "list":
        for p in ps:
            print(f'{p["dir"]} | {p["name"]} | {p["label"]} | {p["email"]}')
        return
    q = " ".join(sys.argv[2:]).strip().lower()
    if not q:
        sys.exit("resolve needs a query")
    exact = [p for p in ps if q in (p["dir"].lower(), p["email"].lower())]
    hits = exact or [p for p in ps if any(q in str(p[k]).lower() for k in p)]
    if len(hits) != 1:
        print(("No profile matches " if not hits else "Ambiguous, matches several: ") + repr(q), file=sys.stderr)
        for p in (hits or ps):
            print(f'  {p["dir"]} | {p["name"]} | {p["label"]} | {p["email"]}', file=sys.stderr)
        sys.exit(3)
    print(hits[0]["dir"])


if __name__ == "__main__":
    main()
