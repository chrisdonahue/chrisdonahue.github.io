"""Clip A, clip B, and the click when the hand picks B. The clips are two answers to one real prompt; the listener chose B."""
import numpy as np

from clip import RATE, fade, read

LENGTH = 9 * RATE


def track():
    sound = np.zeros((LENGTH, 2))
    # Each clip sounds while its playhead moves. The gains make them equally loud, so that loudness can't decide.
    for name, start, stop, gain in ("arena-a", .065, .30, .78), ("arena-b", .335, .57, .87):
        place(sound, fade(read(name, 2)[:round((stop - start) * LENGTH)], .008, .2) * gain, start)
    # The hand is all the way down at 68.2%.
    t = np.arange(round(.05 * RATE))[:, None] / RATE
    click = np.sin(2 * np.pi * 1500 * t) * np.exp(-t / .002) + .7 * np.sin(2 * np.pi * 240 * t) * np.exp(-t / .007)
    place(sound, .16 * click, .682)
    return sound


def place(sound, clip, at):
    start = round(at * LENGTH)
    sound[start:start + len(clip)] += clip
