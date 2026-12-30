"""Mouse clicks and a pocket calculator, made from nothing but numpy."""
import numpy as np

RATE = 48000
LENGTH = 8                                         # seconds, the picture's --len
WIDTH = 640                                        # of the picture, for panning

# Digits are multiples of 440 Hz, so 2 + 2 = 4 is true of the notes as well.
TWO, FOUR, PLUS, EQUALS = 880, 1760, 990, 660
WRONG = TWO / 4 * 15 / 16                          # the 2 key's note, two octaves down and a semitone flat

PRESSES = [                                        # button down, button up, key, where the cursor is
    (.100, .1112, TWO, 146),
    (.180, .1898, PLUS, 250),
    (.260, .2705, TWO, 144),
    (.350, .3628, EQUALS, 252),
    (.685, .6975, EQUALS, 572),
]
BEFORE, AFTER = 160, 480                           # the middle of each app
CLEAN, DULL = {1: 1, 3: .06}, {1: 1, 2: .2, 3: .3, 5: .08}      # partials and their levels
RESULTS = [                                        # each pair starts as its number is fully there
    (.370, WRONG, .10, DULL, .27, BEFORE),
    (.390, WRONG, .10, DULL, .27, BEFORE),
    (.705, TWO, .10, CLEAN, .15, AFTER),
    (.725, FOUR, .32, CLEAN, .15, AFTER),
]
ARROW, ARRIVED = .46, .57                          # the arrow starts to grow; the new app is in place

# What rings when the button moves: Hz, seconds to fade by 1/e, level
DOWN = [(310, .007, .6), (1750, .0026, 1), (3300, .0016, .75), (5400, .001, .4)]
UP = [(760, .003, .3), (2900, .0017, 1), (4700, .0012, .7), (7600, .0008, .35)]


def track():
    rng = np.random.default_rng(22)
    track = np.zeros((LENGTH * RATE, 2))

    for down, up, key, x in PRESSES:
        place(track, click(rng, DOWN, gap=.0017), down, x, .41 * rng.uniform(.85, 1))
        place(track, click(rng, UP, gap=.0009), up, x, .2 * rng.uniform(.85, 1))
        place(track, tone(key, .06, CLEAN), down, x, .16)
    for at, hz, seconds, partials, level, x in RESULTS:
        place(track, tone(hz, seconds, partials), at, x, level)
    place(track, air(rng, ARRIVED - ARROW), ARROW, (BEFORE + AFTER) / 2, .005)

    return room(rng, track)


def click(rng, modes, gap):
    """Two tiny knocks, `gap` seconds apart, ringing through a few plastic resonances. No two are alike."""
    knock = .25 * rng.normal(size=samples(.0015)) * np.linspace(1, 0, samples(.0015)) ** 2
    knock[0] = 1
    hit = np.zeros(samples(.004))
    for at, level in (0, 1), (gap * rng.uniform(.85, 1.15), .55):
        hit[samples(at):][:len(knock)] += level * knock
    t = np.arange(samples(.05)) / RATE
    ringing = sum(level * np.sin(2 * np.pi * hz * rng.uniform(.96, 1.04) * t) * np.exp(-t / fade * rng.uniform(.9, 1.1))
                  for hz, fade, level in modes)
    sound = np.convolve(hit, ringing) + .3 * np.pad(hit, (0, len(ringing) - 1))
    return sound / abs(sound).max()


def tone(hz, seconds, partials):
    """A soft beep, like a small speaker behind plastic."""
    t = np.arange(samples(seconds)) / RATE
    wave = sum(level * np.sin(2 * np.pi * hz * n * t) for n, level in partials.items())
    return wave * np.exp(-2.5 * t / seconds) * ramp(t / .004) * ramp((seconds - t) / .02)


def air(rng, part):
    """A breath of noise that rises a little as it passes."""
    t = np.linspace(0, 1, samples(part * LENGTH))
    noise = rng.normal(size=(2, len(t) + 63))
    soft = [np.convolve(n, np.hanning(66)[1:-1], 'valid') for n in noise]
    turn = 2 * np.pi * np.cumsum(1600 + 1800 * t) / RATE
    sound = soft[0] * np.cos(turn) + soft[1] * np.sin(turn)
    return sound / sound.std() * np.sin(np.pi * t) ** 2


def room(rng, track):
    """A few dozen faint early reflections off a desk and walls, different at each ear."""
    wet = np.zeros_like(track)
    for ear in 0, 1:
        for at in rng.uniform(.004, .045, 28):
            wet[samples(at):, ear] += rng.choice([-1, 1]) * .09 * np.exp(-at / .016) * track[:-samples(at)].mean(axis=1)
        wet[:, ear] = np.convolve(wet[:, ear], np.hanning(14)[1:-1] / 6.5, 'same')
    return track + wet


def place(track, sound, at, x, level):
    """Adds a sound at a fraction of the picture's length, leaning gently towards x."""
    start = round(at * len(track))
    angle = np.pi / 4 * (1 + .4 * (2 * x / WIDTH - 1))
    track[start:start + len(sound)] += level * np.outer(sound, [np.cos(angle), np.sin(angle)])


def ramp(x):
    return np.sin(np.pi / 2 * np.clip(x, 0, 1)) ** 2


def samples(seconds):
    return round(seconds * RATE)
