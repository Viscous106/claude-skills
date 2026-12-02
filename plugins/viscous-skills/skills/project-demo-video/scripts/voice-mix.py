#!/usr/bin/env python3
"""Narrate a silent video with Piper (offline neural TTS) and mux the voice under it.

usage (run inside the output dir):  python3 voice-mix.py demo.mp4 lines.json demo-voiced.mp4
lines.json: [[start_seconds, "text"], ...]   (finish.mjs writes it from timeline.json)

Needs piper + ffmpeg, on NixOS:  env -u LD_LIBRARY_PATH nix-shell -p piper-tts ffmpeg python3 --run "python3 voice-mix.py ..."
The voice model is fetched on first use into ./voice.onnx (+ .json). en_US-lessac-medium is natural; others:
https://huggingface.co/rhasspy/piper-voices  (set PIPER_VOICE=en/en_GB/alan/medium/en_GB-alan-medium to change).
"""
import json, os, subprocess, sys, urllib.request

video, lines_path, out = sys.argv[1:4]
voice_path = os.environ.get("PIPER_VOICE", "en/en_US/lessac/medium/en_US-lessac-medium")
if not os.path.exists("voice.onnx"):
    base = f"https://huggingface.co/rhasspy/piper-voices/resolve/main/{voice_path}"
    for ext, name in ((".onnx", "voice.onnx"), (".onnx.json", "voice.onnx.json")):
        print("downloading", name)
        urllib.request.urlretrieve(base + ext, name)

lines = json.load(open(lines_path))
os.makedirs("vo", exist_ok=True)
durs = []
for i, (_, text) in enumerate(lines, 1):
    subprocess.run(["piper", "--model", "voice.onnx", "--length_scale", "0.95", "--output_file", f"vo/p{i}.wav"],
                   input=text.encode(), check=True, capture_output=True)
    durs.append(float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                                               "-of", "csv=p=0", f"vo/p{i}.wav"])))
for i, (start, _) in enumerate(lines):      # a line must never run into the next one
    if i + 1 < len(lines) and start + durs[i] > lines[i + 1][0]:
        print(f"WARNING: line {i+1} ({durs[i]:.1f}s) overruns line {i+2}: shorten it or re-record with a larger --wpm gap",
              file=sys.stderr)
total = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", video]))
ins = " ".join(f"-i vo/p{i+1}.wav" for i in range(len(lines)))
chains = ";".join(f"[{i+1}:a]adelay={int(s*1000)}|{int(s*1000)},volume=1.4[a{i}]" for i, (s, _) in enumerate(lines))
mix = "".join(f"[a{i}]" for i in range(len(lines)))
fc = f"{chains};{mix}amix=inputs={len(lines)}:normalize=0,alimiter=limit=0.95[out]"
subprocess.run(f'ffmpeg -y -loglevel error -i "{video}" {ins} -filter_complex "{fc}" -map 0:v -map "[out]" '
               f'-c:v copy -c:a aac -b:a 160k -t {total} -movflags +faststart "{out}"', shell=True, check=True)
print("wrote", out)
