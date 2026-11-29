#!/usr/bin/env python3
"""Build a narration track from caption-timed lines and mux it under a video.

usage: python3 voice-mix.py video.mp4 lines.json out.mp4
lines.json: [[start_seconds, "text to speak"], ...]   (starts = when the matching caption/scene appears in the FINAL cut)

Needs (NixOS): env -u LD_LIBRARY_PATH nix-shell -p piper-tts ffmpeg python3 --run "python3 voice-mix.py ..."
and a Piper voice next to the script: voice.onnx + voice.onnx.json, e.g.
  curl -sL -o voice.onnx      https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/lessac/medium/en_US-lessac-medium.onnx
  curl -sL -o voice.onnx.json https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/lessac/medium/en_US-lessac-medium.onnx.json
"""
import json, subprocess, sys, os
video, lines_path, out = sys.argv[1:4]
lines = json.load(open(lines_path))
os.makedirs("vo", exist_ok=True)
durs = []
for i, (_, text) in enumerate(lines, 1):
    subprocess.run(["piper", "--model", "voice.onnx", "--length_scale", "0.93", "--output_file", f"vo/p{i}.wav"],
                   input=text.encode(), check=True, capture_output=True)
    durs.append(float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f"vo/p{i}.wav"])))
for i, (s, _) in enumerate(lines):          # never let a line run into the next one
    if i + 1 < len(lines) and s + durs[i] > lines[i + 1][0]:
        print(f"WARNING: line {i+1} ({durs[i]:.1f}s) overruns line {i+2}; shorten the text or move the start", file=sys.stderr)
total = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", video]))
ins = " ".join(f"-i vo/p{i+1}.wav" for i in range(len(lines)))
chains = ";".join(f"[{i+2}:a]adelay={int(s*1000)}|{int(s*1000)},volume=1.5[a{i}]" for i, (s, _) in enumerate(lines))
mix = "".join(f"[a{i}]" for i in range(len(lines)))
fc = (f"{chains};{mix}amix=inputs={len(lines)}:normalize=0[voice];[1:a]volume=0.3[mus];"
      f"[mus][voice]amix=inputs=2:normalize=0,alimiter=limit=0.95[out]")   # input 1 = the video again, for its music bed
subprocess.run(f'ffmpeg -y -loglevel error -i "{video}" -i "{video}" {ins} -filter_complex "{fc}" -map 0:v -map "[out]" '
               f'-c:v copy -c:a aac -b:a 160k -t {total} -movflags +faststart "{out}"', shell=True, check=True)
print("wrote", out)
