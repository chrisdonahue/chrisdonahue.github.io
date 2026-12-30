---
name: add-spotlight
description: Add, replace or change a project in the Research section of chrisdonahue.com, including its short animation.
---

# Add a research project

A project is an entry in `content/spotlights.yaml` plus an animated picture in `spotlights/`.

1. The paper has to be in `content/papers.yaml` first. Use the `add-paper` skill if it isn't.
2. Ask Chris for the tagline if they didn't give one. It is a short noun phrase, like "Post-training for music decompilation".
3. Each group ("recent", "formative") shows three. Ask which one to retire. Leave its picture in `spotlights/`.
4. Read `spotlights/README.md`, the contract for the pictures, and look at the existing ones. Then make `spotlights/name.svg`.

## Making the picture

- Find the one idea, and show it happening. A person who has never heard of the paper should get it in a single pass. If you need a caption, it isn't there yet.
- Design the still first. It has to explain the idea without moving, because that is what many people see. Show it to Chris before animating.
- 640 by 400 with 40 units of margin, on `#f4f4f3`. Flat shapes, 3-unit lines, large type (it is about 400px wide on the page). Color carries meaning: green is chosen or right, red is wrong, gray is everything else.
- Then three or four beats in 6 to 10 seconds, one thing moving at a time, with short pauses to read. End on the still.
- Everything it claims has to be true to the paper.

## Giving it a sound

Optional, and only when the research has a sound of its own: a clip from the dataset, the output of the model, the notes in the picture. Never a stock effect. Without one the picture is silent, like the one for infilling.

- Add `spotlights/sound/name.py` with a `track()` function, and its credit to `spotlights/sound/README.md`. Running `make.py` writes `spotlights/name.mp3`, exactly as long as the picture.
- Recorded clips go in `spotlights/sound/clips/`, cut to the seconds used. Write down where each one comes from and its license in `spotlights/sound/README.md`. If the license isn't clear, ask Chris before committing it.
- You can't hear it. Measure the timing and the loudness, then ask Chris to listen.

## Checking it

Step through it frame by frame, then run `uv run render/build.py --serve`, click the page once so the browser allows sound, and hover over it. On a phone it plays when scrolled to. Leave `content/spotlights.yaml` unstaged, for Chris to review and commit.
