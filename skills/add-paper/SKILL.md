---
name: add-paper
description: Add a paper to chrisdonahue.com, or update one that was accepted, published, or got new links. Use for "add this paper", an arXiv link, "X got into ICML", "we put up a preprint", or a new project page or code link for a paper.
---

# Add or update a paper

Papers live in `content/papers.yaml`. Its header explains every field. Read it first.

## Which case is it?

| Situation | Do |
|---|---|
| New preprint | New entry with a `preprint` block |
| Published, never a preprint | New entry with a `published` block |
| A preprint that got accepted | Add a `published` block to its entry. Keep the `preprint` block and the id |
| New links or an award | Edit `links`, or add `honor: Best Paper` to `published` |

Always search the file for the title and the first author first. A paper can be listed under an earlier title, and two entries for one paper is the most common mistake.

A paper on arXiv is public. Its acceptance may not be, and neither is anything Chris only told you about, so ask before writing it down. The repo is public, comments and history included.

## 1. Get the facts from the source

For arXiv, use the record, not the PDF or your memory:

```bash
curl -s "https://export.arxiv.org/api/query?id_list=2607.01849"
```

Copy the title, every author in order, and the date of the first version (`<published>`). Otherwise use the publisher's page. Look at the first page of the PDF for equal-contribution marks, and write them as `*` for equal first and `**` for equal senior.

- `id`: short, lowercase, with hyphens, like `piano-genie`. It never changes, because news, projects and web addresses point to it.
- `tags`: the main topic first. DSP is for a new way to process or generate audio itself, not for symbolic music or benchmarks.
- `authors`: everyone, however many. The page shortens long lists.
- `links`: every paper needs `pdf`, a direct link to the file. For arXiv it is `https://arxiv.org/pdf/` and the id, with no version. Then look for a project page, demo, code, data, model, video, slides, poster or blog post: in the record's `<arxiv:comment>`, in the whole PDF, on the project page, and in the code's README. Open each one before adding it.
- `submitted`: the final paper deadline from the venue's own call for papers. For a journal, the day it was submitted. Leave it out if you can't find it. The build asks about the missing ones, except for journals.
- Spell students exactly as in `content/people.yaml`. If a student prints their name differently on this paper, keep the spelling from `people.yaml` and tell Chris.
- If a new student wrote it, add them to `people.yaml` too. Ask Chris when they started, whether they get a filter button, and for a picture.
- If the venue is new, add it to `content/venues.yaml` with its full name and its type: `conference`, `journal` or `workshop`. ISMIR Late-Breaking Demos are a workshop. Ask Chris if it isn't clear. Leave out `acceptance`, which is Chris's to fill in.
- `year` is the year of the conference, not of the acceptance.
- When a preprint is accepted, compare its title and authors with the final version. If they changed, update them and tell Chris.
- A workshop paper that later gets into a conference: replace its `published` block. A paper has only one.
- Anything you can't confirm gets a `check:` line, never a guess.

## 2. Write the words

- `gist`: under about 8 words, concrete, no jargon, no period. What it does, or why it's surprising. "Guitar Hero but in reverse", "Notate a score as you play piano". Not "A novel framework for...".
- `summary`: two short sentences, from the abstract. What it does, then the finding or idea that makes it worth reading. Numbers only if the abstract states them.
- Add `draft: true`. Chris removes it.

Papers go newest first, by the preprint date or the submitted date, whichever is earlier. The site sorts them by itself, so the file only has to be close. Put a new entry where it belongs.

## 3. News

Offer one line for `content/news.md`, and add it if Chris wants it. See the `add-news` skill.

## 4. Check

```bash
uv run render/build.py
```

Then show Chris the entry, and say what you couldn't confirm. Don't stage or commit it. Chris reviews and commits everything in `content/`.
