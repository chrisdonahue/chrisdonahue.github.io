# The sounds of the research pictures

`uv run spotlights/sound/make.py` makes `name.mp3` for every picture that has a sound, and checks that each one is exactly as long as its picture. It needs ffmpeg. Timing is written as fractions of the length, the same percentages as in the SVG, so the two can be read side by side.

| Sound | What it is | Where it comes from |
|---|---|---|
| `arena` | Two answers to one prompt. The listener chose B, and so does TuneJury (75%), both from the full 30-second clips | [Music Arena dataset](https://huggingface.co/datasets/music-arena/music-arena-dataset), battle `1bd0f7b6-9ab3-4e02-919c-02a770862ac1`. A is MusicGen Medium, from 18.692 s. B is Lyria 3 Clip, from 18.165 s. The scores are in the [TuneJury repository](https://github.com/yonghyunk1m/TuneJury) |
| `decomposer` | The three lines of code in the picture, with Strudel's default sound and tempo, rebalanced and softened, and the last chord left to ring | [Strudel](https://strudel.cc), rendered by `strudel/decomposer.html` |
| `interaction` | Mouse clicks and a pocket calculator | Made in code |
| `piano-genie` | The keys that light up | [Strudel](https://strudel.cc)'s piano, rendered by `strudel/piano-genie.html` |
| `wavegan` | One second of a real bird, then one second from the model | [WaveGAN sound examples](https://chrisdonahue.com/wavegan_examples/), bird vocalizations: "Real data" 25 of 50, "WaveGAN" 34 of 50 |

`ilm` is about filling in blanks in text, so it is silent.

## Credits

One line per sound. `make.py` puts it inside the MP3, and the site shows it at the end of /AGENTS.md.

- `arena`: Two AI-generated clips, by MusicGen Medium and Lyria 3 Clip, from the Music Arena dataset (https://huggingface.co/datasets/music-arena/music-arena-dataset), CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Shortened, faded and leveled.
- `decomposer`: Rendered with Strudel (https://strudel.cc).
- `interaction`: Synthesized in code.
- `piano-genie`: Salamander Grand Piano V3 by Alexander Holm (https://archive.org/details/SalamanderGrandPianoV3), CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/). Played by Strudel (https://strudel.cc), shortened and mixed.
- `wavegan`: Real bird recorded by Peter Boesman, xeno-canto (https://www.xeno-canto.org/contributor/OOECIWCSWV), CC BY-NC-ND 4.0 (https://creativecommons.org/licenses/by-nc-nd/4.0/). Shortened and faded. Generated bird by WaveGAN.

**Not settled:** Peter Boesman's license doesn't allow sharing a recording that is timed to a moving picture, so `wavegan.mp3` and `clips/wavegan-real.flac` stay out of this public repo until he agrees. Without them the WaveGAN picture is silent, and `make.py` stops when it gets there.
