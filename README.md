# chrisdonahue.com

Everything public about me lives in [content/](content/) as plain text. A small script turns it into [the website](https://chrisdonahue.com), [the version for agents](https://chrisdonahue.com/AGENTS.md), and BibTeX.

## Change something

Edit a file in `content/` and push to `main`. The site updates by itself in a minute or two.

| To change | Edit |
|---|---|
| News | [news.md](content/news.md), one line per item |
| Papers | [papers.yaml](content/papers.yaml) |
| Students | [people.yaml](content/people.yaml), one line each, pictures in `people/` |
| Name, roles, bio, links | [profile.yaml](content/profile.yaml) |
| Research projects | [spotlights.yaml](content/spotlights.yaml) |
| Venue names | [venues.yaml](content/venues.yaml) |
| Files to host, like PDFs | `files/`, served at chrisdonahue.com/name.pdf |

Each file explains itself at the top. If something is wrong, the build says where and nothing gets published.

Or ask Claude Code: "add this paper", with an arXiv link. It also knows how to mark a preprint as accepted, add news, and make a research animation.

## See it first

```bash
uv run render/build.py --serve
```

That shows the site at http://localhost:8000 and rebuilds as you edit. It needs [uv](https://docs.astral.sh/uv/) and nothing else.

## The rest

`layout/`, `render/`, `spotlights/` and `skills/` are looked after by agents, who should read [AGENTS.md](AGENTS.md). This repo is public, history included, so nothing unannounced goes in it.
