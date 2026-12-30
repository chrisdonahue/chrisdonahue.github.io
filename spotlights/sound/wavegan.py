"""A real bird sings, then a generated one: a second from the training data, then a second from the model."""
import numpy as np

from clip import RATE, fade, read

LENGTH = 8.5


def track():
    sound = np.zeros((round(LENGTH * RATE), 1))
    # Gains bring both to -26 LUFS, a little under the others, because high whistles carry.
    for name, start, gain in ("wavegan-real", .06, -17.3), ("wavegan-generated", .68, -12.2):
        bird = fade(high_pass(read(name, 1), 400), .01, .04) * 10 ** (gain / 20)
        first = round(start * LENGTH * RATE)
        sound[first:first + len(bird)] += bird
    return sound


def high_pass(sound, hz):
    """Rolls off gently below hz, without moving anything in time."""
    f = np.fft.rfftfreq(len(sound), 1 / RATE)[:, None]
    return np.fft.irfft(np.fft.rfft(sound, axis=0) * f**2 / (f**2 + hz**2), len(sound), axis=0)
