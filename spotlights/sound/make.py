#!/usr/bin/env -S uv run --quiet
# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy"]
# ///
"""Makes the sounds of the research pictures: `uv run spotlights/sound/make.py`, or with names to make only some.

Each sound is a file here with one function, track(), that returns samples at 48 kHz. This writes name.mp3 next to
name.svg, after checking that it fits the picture. It needs ffmpeg.
"""
import importlib
import re
import subprocess
import sys
from pathlib import Path

import numpy as np

sys.dont_write_bytecode = True
HERE = Path(__file__).parent
RATE = 48000
CREDITS = {
    "arena": "Clips from the Music Arena dataset, CC BY 4.0, shortened",
    "decomposer": "Rendered with Strudel",
    "interaction": "Synthesized in code",
    "piano-genie": "Rendered with Strudel. Salamander Grand Piano by Alexander Holm, CC BY 3.0",
    "wavegan": "Real bird recorded by Peter Boesman, xeno-canto, CC BY-NC-ND 4.0. Generated bird by WaveGAN",
}


def make(name):
    svg = (HERE.parent / f"{name}.svg").read_text()
    length = float(re.search(r"--len: ([\d.]+)s", svg)[1])
    sound = importlib.import_module(name.replace("-", "_")).track()
    edge = round(.02 * RATE)
    problems = [what for what, wrong in {
        f"is {len(sound) / RATE:.3f} s long, but the picture takes {length} s": len(sound) != round(length * RATE),
        "doesn't start and end in silence": max(abs(sound[:edge]).max(), abs(sound[-edge:]).max()) > .001,
        "is too loud (over -3 dB)": abs(sound).max() > .708,
    }.items() if wrong]
    if problems:
        sys.exit(f"{name} {' and '.join(problems)}")
    out = HERE.parent / f"{name}.mp3"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", str(sound.shape[1]), "-i", "-",
                    "-c:a", "libmp3lame", "-q:a", "3", "-metadata", f"comment={CREDITS[name]}", out],
                   input=sound.astype("<f4").tobytes(), check=True)
    print(f"{out.name}: {length} s, {out.stat().st_size // 1000} KB")


if __name__ == "__main__":
    for name in sys.argv[1:] or CREDITS:
        make(name)
