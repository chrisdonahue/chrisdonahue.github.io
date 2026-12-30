---
name: add-news
description: Add an item to the News section of chrisdonahue.com. Use for preprints, acceptances, books, awards, press, talks, releases, funding, or people joining and graduating.
---

# Add news

One line in `content/news.md`, newest first:

```
- 2026-10-22 press: CMU covers [MultiVerse](https://www.cs.cmu.edu/news/...).
```

The header of the file lists the types. `preprint` is for announcing a new preprint, and `paper` is for one that was accepted or published. If the day doesn't matter, write `2026-10`.

- One short sentence, with a period. Start with the thing, not with "Excited to". No exclamation marks.
- Link papers by id: `[Decomposer](paper:decomposer)`. If the paper isn't in `papers.yaml` yet, use the `add-paper` skill first.
- Combine related items: "Two papers accepted to ICLR 2027: ...".
- Is it public? Funding, gifts and acceptances are often known before they're announced. If Chris hasn't said, ask. Never write grant amounts. The file is public, comments included.
- The site shows the last 12 months. Older lines stay in the file and in /AGENTS.md.

Run `uv run render/build.py` to check it. Don't stage or commit it. Chris reviews and commits everything in `content/`.
