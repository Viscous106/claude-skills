#!/usr/bin/env bash
# Launch a visible Chrome on Hyprland workspace 5 (silently, so the user's view never changes) with a CDP port for
# Playwright's connectOverCDP. Run outside the Bash sandbox (Chrome cannot start inside it).
#
# usage: launch-chrome.sh <start-url> [--profile <name>] [--port N] [--refresh] [--data-dir DIR]
#        launch-chrome.sh --list
#
#   --profile  one of the user's real Chrome profiles (see --list; match by picker name, email or dir name, e.g.
#              "OPEN SOURCE", "kartik", "Profile 1"). Omit for a throwaway profile.
#   --refresh  re-copy the profile from the real one (default: reuse the existing copy, so a login done once by hand
#              survives relaunches).
#
# Why a copy: Chrome 136+ ignores --remote-debugging-port on its default data dir (~/.config/google-chrome), so the
# real profile cannot be driven in place. The chosen profile is cloned (cookies, logins, extensions; caches skipped)
# into ~/.cache/manual-tester/chrome/<dir>/ and launched from there, with sync off so nothing is pushed to the account.
# The real profile is only read, never modified.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
url="" port=9222 want="" refresh=0 datadir=""
while [ $# -gt 0 ]; do
  case "$1" in
    --list)     exec python3 "$here/chrome-profiles.py" list ;;
    --profile)  want="${2:?--profile needs a name}"; shift 2 ;;
    --port)     port="${2:?--port needs a number}"; shift 2 ;;
    --refresh)  refresh=1; shift ;;
    --data-dir) datadir="${2:?--data-dir needs a path}"; shift 2 ;;
    -*)         echo "unknown option $1" >&2; exit 64 ;;
    *)          url="$1"; shift ;;
  esac
done
[ -n "$url" ] || { echo "usage: launch-chrome.sh <start-url> [--profile <name>] [--port N] [--refresh] | --list" >&2; exit 64; }
workspace=5

profile_args=""
if [ -n "$want" ]; then
  # Exits non-zero and prints the candidates when the name matches nothing or several profiles.
  pdir="$(python3 "$here/chrome-profiles.py" resolve "$want")"
  real="${CHROME_USER_DATA:-$HOME/.config/google-chrome}"
  profile="${datadir:-$HOME/.cache/manual-tester/chrome/${pdir// /_}}"
  if [ "$refresh" = 1 ] || [ ! -d "$profile/$pdir" ]; then
    mkdir -p "$profile"
    cp "$real/Local State" "$profile/Local State"
    rsync -a --delete \
      --exclude='Cache/' --exclude='Code Cache/' --exclude='GPUCache/' --exclude='DawnCache/' --exclude='GrShaderCache/' \
      --exclude='ShaderCache/' --exclude='Service Worker/CacheStorage/' --exclude='Service Worker/ScriptCache/' \
      --exclude='optimization_guide*' --exclude='Crashpad/' --exclude='*.lock' --exclude='Singleton*' \
      "$real/$pdir/" "$profile/$pdir/"
  fi
  profile_args="--profile-directory=\\\"$pdir\\\" --disable-sync"
  echo "using real profile '$pdir' (copy at $profile)"
else
  profile="${datadir:-$(mktemp -d)}"
fi

# Not set inside the tool shell; take the running instance.
export HYPRLAND_INSTANCE_SIGNATURE="${HYPRLAND_INSTANCE_SIGNATURE:-$(ls "$XDG_RUNTIME_DIR/hypr" | head -1)}"

before="$(hyprctl activeworkspace -j | python3 -c 'import json,sys;print(json.load(sys.stdin)["id"])')"

# Hyprland's Lua dispatcher: the old "[workspace 5 silent]" rule syntax is rejected.
# ai-tabs-extension keeps every tab in a tab group named "AI" so the user can see which tabs Claude is using. Chrome 152
# ignores --load-extension, so it is loaded over CDP (below), which needs this flag.
ext_args="--enable-unsafe-extension-debugging"

hyprctl dispatch "hl.dsp.exec_cmd(\"google-chrome --user-data-dir=\\\"$profile\\\" $profile_args $ext_args --remote-debugging-port=$port --no-first-run --no-default-browser-check $url\", { workspace = \"$workspace silent\" })" >/dev/null

for _ in $(seq 1 30); do
  curl -s "localhost:$port/json/version" >/dev/null && break
  sleep 1
done
curl -s "localhost:$port/json/version" >/dev/null || { echo "Chrome did not come up on :$port" >&2; exit 1; }

node "$here/load-extension.mjs" "$port" "$here/ai-tabs-extension" || echo "WARNING: AI tab group not active (extension failed to load)" >&2

after="$(hyprctl activeworkspace -j | python3 -c 'import json,sys;print(json.load(sys.stdin)["id"])')"
[ "$before" = "$after" ] || echo "WARNING: active workspace changed ($before -> $after)" >&2

# The user may have their own Chrome open: find OUR window by the process that owns our profile, and wait for it to
# map (CDP comes up before the window does).
pid="$(pgrep -f -- "--user-data-dir=\"?$profile\"? .*--remote-debugging-port=$port" | head -1 || true)"
[ -n "$pid" ] || pid="$(pgrep -f -- "--remote-debugging-port=$port" | head -1)"
placed=""
for _ in $(seq 1 20); do
  placed="$(hyprctl clients -j | PID="$pid" python3 -c '
import json,os,sys
for c in json.load(sys.stdin):
    if c["pid"] == int(os.environ["PID"]):
        print(c["workspace"]["id"]); break')"
  [ -n "$placed" ] && break
  sleep 0.5
done

echo "CDP:     http://localhost:$port"
echo "profile: $profile${pdir:+  (Chrome profile: $pdir)}"
echo "pid:     $pid   (kill this pid to close the test browser)"
echo "window:  workspace ${placed:-NOT FOUND} (expected $workspace)"
[ "$placed" = "$workspace" ] || { echo "WARNING: test window is not on workspace $workspace" >&2; exit 2; }
