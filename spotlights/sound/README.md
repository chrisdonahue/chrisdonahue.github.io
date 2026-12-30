# The sounds of the research pictures

`uv run spotlights/sound/make.py` makes `name.mp3` for every picture that has a sound, and checks that each one is exactly as long as its picture. It needs ffmpeg. Timing is written as fractions of the length, the same percentages as in the SVG, so the two can be read side by side.

| Sound | What it is | Where it comes from |
|---|---|---|
| `arena` | Two answers to one prompt. The listener chose B, and so does TuneJury (75%) | [Music Arena dataset](https://huggingface.co/datasets/music-arena/music-arena-dataset), battle `1bd0f7b6-9ab3-4e02-919c-02a770862ac1`. A is MusicGen Medium, from 18.692 s. B is Lyria 3, from 18.165 s. The scores are in the [TuneJury repository](https://github.com/yonghyunk1m/TuneJury) |
| `decomposer` | The three lines of code in the picture, with the default sound and tempo | [Strudel](https://strudel.cc), rendered by `strudel/decomposer.html` |
| `interaction` | Mouse clicks and a pocket calculator | Made in code |
| `piano-genie` | The keys that light up | [Strudel](https://strudel.cc)'s piano, rendered by `strudel/piano-genie.html` |
| `wavegan` | One second from the training data, then one second from the model | [WaveGAN sound examples](https://chrisdonahue.com/wavegan_examples/), bird vocalizations: "Real data" 25 of 50, "WaveGAN" 34 of 50 |

`ilm` is about filling in blanks in text, so it is silent.

## Credits

- Clips from the Music Arena dataset, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), shortened and faded.
- Salamander Grand Piano by Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), played by Strudel.
- Real bird recorded by Peter Boesman, xeno-canto, [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/).

The same credits are inside each MP3, as its comment.
