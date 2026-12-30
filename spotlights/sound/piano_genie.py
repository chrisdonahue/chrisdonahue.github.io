"""Each key on a piano for as long as it is lit (strudel/piano-genie.html rendered the clip)."""
import numpy as np

from clip import RATE, read

SAMPLES = round(7.5 * RATE)


def track():
    time = np.arange(SAMPLES) / SAMPLES    # 0 to 1, as in the keyframes
    mix = np.zeros((SAMPLES, 1))
    # The first key lights up at 20%. One channel, because the piano's two microphones cancel each other on small speakers.
    mix[round(.2 * SAMPLES):] = read("piano-genie", 2)[:, 1:]
    # The closing chord comes at 84% and rings into a slow fade.
    fade = np.interp(time, [.87, .995], [0, 1])
    return 1.25 * mix * np.cos(fade * np.pi / 2)[:, None] ** 2
