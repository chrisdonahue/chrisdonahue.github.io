"""A real bird sings, then a generated one: a second of each."""
import numpy as np

from clip import RATE, fade, read

LENGTH = 8.5


def track():
    sound = np.zeros((round(LENGTH * RATE), 1))
    # Gains bring both to -26 LUFS, a little under the others, because high whistles carry.
    for name, start, gain in ("wavegan-real", .06, -17.3), ("wavegan-generated", .68, -12.2):
        bird = fade(read(name, 1), .01, .04) * 10 ** (gain / 20)
        first = round(start * LENGTH * RATE)
        sound[first:first + len(bird)] += bird
    return sound
