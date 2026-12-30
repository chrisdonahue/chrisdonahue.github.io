# For agents working on this repo

This is the source of chrisdonahue.com, the personal site of Chris Donahue. This file is about maintaining it. (The file served at chrisdonahue.com/AGENTS.md is a different one: it is generated from `layout/agents.md.j2` and is about Chris.)

## The idea

One set of facts, several views. `content/` is meant to outlive any design: it says what is true, never how it looks. Everything else can be thrown away and rebuilt.

| Folder | What | Who edits it |
|---|---|---|
| `content/` | The facts | Chris, by hand. You, only when asked, and you never stage or commit it. |
| `layout/` | Templates, styles, scripts | You |
| `spotlights/` | The research animations. They know nothing about the site, so they survive redesigns | You |
| `render/` | `content.py` reads and checks the content, `build.py` writes `dist/` | You |
| `skills/` | How to add papers, news and animations. `.claude/skills` points here | You |

`uv run render/build.py` builds `dist/`. Add `--serve` to watch and rebuild. A push to `main` builds and deploys through `.github/workflows/website.yml`. Nothing rebuilds it on a schedule, by Chris's choice. The Python packages are pinned in `render/build.py.lock`; update them with `uv lock --script render/build.py --upgrade`.

## Rules for content

- **Never stage or commit anything in `content/`.** Chris reviews every change there with `git diff`, then stages and commits it by hand. Make the change, say what changed, and stop there. When you commit other work, name its files. No `git add .`, no `git commit -a`.
- As a rule of thumb, `content/` holds general information that could be viewed in different ways: a website, a CV, a page for agents. It should have as little as possible to do with how this website is laid out. If a value only makes sense on the page, like where someone sits on the staff, work it out in `render/` or `layout/`.
- **This repo is public, including its history, comments and drafts.** Unannounced papers, private gifts, grant amounts, phone numbers and Chris's plain email address never go in it, not even in a comment. If a request involves something that might not be public yet, ask.
- The YAML files share one format. Each is a list of entries (`profile.yaml` is a single one, because there is one Chris). An entry starts with the name other files use for it: `id` for papers, `name` for people, `short` for venues. Fields go one per line. `{...}` is only for a few values that make up one fact, like `preprint: {arxiv: "2607.01849", date: 2026-07-02}`. Each header explains the fields.
- **Never invent a fact.** Titles, authors, dates and venues come from arXiv, the publisher or Chris, never from memory. If you can't confirm something, leave it out or add `check: what is unclear`. The build lists every open question.
- **Wording you wrote is a draft.** Mark papers with `draft: true` until Chris approves the gist and summary. Don't remove the mark yourself.
- Chris may have a file open in an editor. Read it again right before changing it, and change only the lines you need.
- The build is strict on purpose. A mistake stops it with the file, the entry and what to do, and nothing is published. If you find one that slips through, teach `render/content.py` to catch it.
- Relationships are worked out, not written down. Whose picture sits by a paper, whose papers a filter button shows and who is on the lab's staff all follow from names in `papers.yaml` matching names in `people.yaml`. The rules are at the top of `people.yaml`.
- The acceptance numbers in `venues.yaml` are Chris's to fill in. Don't look them up or estimate them. Nothing shows them yet.
- `news.md` keeps every item, and the page shows them a dozen at a time. Long author lists are different: the file has everyone, and the page shortens them.
- `bio` in `profile.yaml` is for introducing Chris at a talk. Only the agents' page shows it.
- Write plainly. No hype, no em dashes, no lists of three for rhythm. Chris is an established professor: say less, and let the work show it.

## Rules for design

Chris asked for "a nice, minimal template, with accents of my personality shining through", and "super clean, minimal, less is more". Fast, smart and fun should be felt rather than claimed.

- White page, near-black text, one gray for text. **The page itself has no color.** Color comes from pictures: faces, icons, the lab logo, the research animations. No CMU red, no blue-gray.
- One typeface, Figtree, in two weights (400, 600) and three sizes (`--s`, `--m`, `--l`), except the goal under the name, which is a little smaller than the name, and the names on the staff, which shrink with it. Semibold is for headings, gists, venues and whatever is chosen. Before adding a fourth of anything, remove something.
- No cards, shadows, gradients, badges, pills, glows, big rounded boxes or fade-in-on-scroll. They read as machine-made.
- Headings on the left, content on the right. Under 960px, headings go above. Research does it at 1200px, because three pictures need the width.
- Touch targets are at least 44px. Text contrast is at least 4.5:1. Everything works from a keyboard, with reduced motion, and mostly without JavaScript: the papers, news and pictures all still show.
- The lab staff stays on one line at every width. It shrinks to fit (`--space` in `style.css`). Names share one line above. Faces follow a short tune, `TUNE` in `build.py`, by position and not by person.

**The faces next to papers.** Whoever led a paper is big, and so is every co-lead. The first author is the same size and in the same place on every paper. Co-leads go behind, down and to the right. Anyone without a picture gets a plain icon. Others Chris mentored sit on the rim, much smaller. Someone whose `kind` is `collaborator` never does, only people he mentored. Chris is shown on papers he led, but he isn't one of the filters. Pointing at a face shows the role and the name, like "Co-First Author: Wayne Chi", and clicking it opens the person's `url`, if `people.yaml` has one. (They may be smaller than 44px, because the names in the author list are links too.) Before the gist, orals get a 🗣️ and any other honor a 🏅.

**Links to papers.** They lead to the top of the Papers section, not to the paper itself, which would land in the middle of a list. The filters are cleared, the right page opens, and the paper is marked in gray until it has been seen.

**The string.** The line under Chris's name is a real plucked string. Nothing on the page should hint at it, and until someone plays it, it must look exactly like a plain rule. It needs clear space above and below, and all of that space can be grabbed. A mouse that crosses it plucks it, also when the page scrolls the string past the mouse. The faster the mouse, the farther it pulls and the louder it sounds, up to about half of a full pull, and always clean. It slips off a slow mouse after about 6px, so small, quick wiggles pluck too. Pressed, it can be pulled much farther. It is silent until it is let go (Chris tried a hum and a creak, and wanted neither). Let go from all the way out, or nearly, it always rips: loud and saturated, but never clipped. People let go while already moving back, so what counts is how far they had it a moment before. Halfway out and below, it is clean. After a dozen plucks without a long pause it grows a node that splits it 3:2. The node can be dragged, and stops at common intervals. Later: a fretboard with several strings and a small network choosing chords. The code is in `layout/js/string/`, where the sound, the drawing and the list of levels are separate. The sound is made live, unlike the animations'.

**The scrambler.** `layout/js/scramble.js` was written by Chris's brother in 2011 and is there as a tribute. It must stay byte for byte what jeffdonahue.com/scramble.js serves, and the build fails if it doesn't. `email.js` adapts it from outside.

**The share card.** `layout/card.png` is what shared links show: a 1200 by 630 screenshot of the name, the goal and the string. Make it again if the name or goal changes.

**The animations.** See `spotlights/README.md`. They play one at a time: on hover, on a click, or on touch screens when scrolled to, taking turns if they share a row. Moving on finishes a story at 100 times the speed, which reads as a jump to the end. A picture isn't a link, only the name under it is. Most have a sound, which `layout/js/soundtrack.js` fades in and out with the watching. Browsers allow sound only after a click, tap or key press on the page, and nothing on the page should ask for one.

**Not human?** The link at the end of the overview shows people the Markdown view (at `/#AGENTS.md`, so back and reload work) and is a plain file for agents. Keep the joke dry.

## Hosting

GitHub Pages, with Cloudflare for the domain only. Don't move it: chrisdonahue.com/wavegan, /ilm, /sheetsage, /LakhNES, /ddc and others are served from Chris's other repos through Pages. `layout/redirects.txt` keeps old addresses working.

**The first launch.** This branch shares no history with the old site on `main`, so it can't be merged. It replaces `main`, and the old site stays in `pre2027_design`. Merging would also bring back the old `publish.yaml`, which would keep publishing the old site over the new one. The old site also serves `/cv.pdf`. Chris is fine with that address breaking until the CV exists. Delete this paragraph afterward.

## Planned

- **A CV**, as a third view of the same content. It needs private facts such as funding and mentoring, which will live in a private submodule at `content/private/`. Only the CV job should be given access, through a read-only deploy key, so the website job can never leak it.
- The next levels of the string.

## Before you say it's done

Build it, then look at it, at about 1440px and 390px wide. If you touched the string, the animations or the scrambler, use them. Commit when asked, and never stage or commit `content/`. A push to `main` publishes, so ask first.
