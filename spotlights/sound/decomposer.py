"""The three lines of code in the picture, each played by Strudel (strudel/decomposer.html rendered the clips)."""
import numpy as np

from clip import RATE, read

SAMPLES = round(9.5 * RATE)


def track():
    time = np.arange(SAMPLES) / SAMPLES    # 0 to 1, as in the keyframes
    music = round(.04 * SAMPLES)           # both passes of the playhead, 4 s each, follow from here without a gap

    voices = [    # balance in dB, and its turn in front: from when it gets its color until the next one does
        ("decomposer-1", 0, .4611, .5926),
        ("decomposer-2", -4, .5926, .7505),
        ("decomposer-3", 1.5, .7505, .8821),       # the bass waits for its own first note
    ]
    mix = np.zeros(SAMPLES)
    for name, balance, turn, end in voices:
        # In the second pass a voice is 4 dB down, or 3 dB up during its turn. Each move takes the 1% before.
        level = balance + np.interp(time, [.4511, .4611, .8721, .8821], [0, -4, -4, 0])
        level += np.interp(time, [turn - .01, turn, end - .01, end], [0, 7, 7, 0])
        voice = read(name, 1)[:, 0]
        mix[music:music + len(voice)] += voice * 10 ** (level[music:music + len(voice)] / 20)

    # A gentle low-pass (6 dB per octave from 2.5 kHz) takes the edge off the triangle waves.
    spectrum = np.fft.rfft(mix, 2 * SAMPLES)
    spectrum /= 1 + 1j * np.fft.rfftfreq(2 * SAMPLES, 1 / RATE) / 2500
    mix = np.fft.irfft(spectrum)[:SAMPLES]

    # The last chord rings out from the end of the second pass.
    return .45 * (mix * np.interp(time, [.8821, .992], [1, 0]))[:, None]
