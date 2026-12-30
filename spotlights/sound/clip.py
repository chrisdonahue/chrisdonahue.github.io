"""Reading and trimming recorded clips."""
import subprocess
from pathlib import Path

import numpy as np

RATE = 48000


def read(name, channels):
    """A clip from clips/, at 48 kHz: one row per sample, one column per channel."""
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", Path(__file__).parent / "clips" / f"{name}.flac",
                          "-f", "f32le", "-ar", str(RATE), "-ac", str(channels), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, "<f4").reshape(-1, channels).astype(float)


def fade(sound, seconds_in, seconds_out):
    """Smooth ends, so nothing clicks."""
    rise, fall = round(seconds_in * RATE), round(seconds_out * RATE)
    sound = sound.copy()
    sound[:rise] *= np.sin(np.linspace(0, np.pi / 2, rise))[:, None] ** 2
    sound[-fall:] *= np.cos(np.linspace(0, np.pi / 2, fall))[:, None] ** 2
    return sound
