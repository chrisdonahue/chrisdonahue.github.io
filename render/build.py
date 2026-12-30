# /// script
# requires-python = ">=3.11"
# dependencies = ["jinja2", "pyyaml", "markdown-it-py"]
# ///
"""Turns content/ and layout/ into the website, in dist/.

    uv run render/build.py            # build
    uv run render/build.py --serve    # build, then show it at http://localhost:8000 and rebuild on every change
"""
import datetime as dt
import functools
import hashlib
import html
import http.server
import json
import re
import shutil
import socket
import subprocess
import sys
import threading
import time
import unicodedata
from pathlib import Path

import jinja2
from markupsafe import Markup

import content

ROOT = Path(__file__).parent.parent
LAYOUT, DIST = ROOT / "layout", ROOT / "dist"
SITE = "https://chrisdonahue.com"
TUNE = [1, 6, 2, 5, 2, 7]                             # where faces sit on the staff, left to right: 0 is the bottom line, 8 the top. Repeats if the lab grows.
SCRAMBLE = "a094095e0cf7d9cf3472431e643ba7b86cda45c6f3c289f1c428294de7c665ae"      # jeffdonahue.com/scramble.js, to the byte


def bibtex(p, venues, taken):
    """One BibTeX entry. Keys look like kim2027decomposer."""
    names = ["{" + a["name"] + "}" if a["name"].endswith(" Team") else a["name"] for a in p["byline"]]     # braces: not a first and last name
    word = next((w for w in re.findall(r"[a-z0-9]+", p["title"].lower()) if w not in {"a", "an", "the", "on", "to", "do", "it", "s", "what"}), "paper")
    plain = unicodedata.normalize("NFKD", names[0].split()[-1]).encode("ascii", "ignore").decode().lower()                               # Ré -> re
    key = re.sub(r"[^a-z]", "", plain) + str(p["year"]) + word
    key = next(k for k in (key + x for x in ["", *"bcdefghijk"]) if k not in taken)
    taken.add(key)
    pub, pre = p.get("published"), p.get("preprint")
    kind, fields = "misc", {}
    if p["type"] == "journal":
        kind, fields = "article", {"journal": venues[pub["venue"]]["name"]}
    elif pub:
        kind, fields = "inproceedings", {"booktitle": venues[pub["venue"]]["name"]}
    if p["track"]:
        fields["note"] = p["track"]
    if pre:
        fields |= {"eprint": pre["arxiv"], "archivePrefix": "arXiv"}
    fields = {"title": "{" + p["title"] + "}", "author": " and ".join(names), **fields, "year": p["year"]}
    esc = lambda v: re.sub(r"(?<!\\)([&%#_$])", r"\\\1", str(v))
    return f"@{kind}{{{key},\n" + "".join(f"  {k} = {{{esc(v)}}},\n" for k, v in fields.items()) + "}\n"


def structured_data(profile, papers, about):
    """What search engines read: who this is, and the papers."""
    me = {"@type": "Person", "@id": SITE + "/#me", "name": profile["name"], "url": SITE + "/", "image": f"{SITE}/people/{profile['photo']}",
          "description": about, "jobTitle": profile["roles"][0]["title"],
          "worksFor": [{"@type": "Organization", "name": r["where"]} for r in profile["roles"]],
          "alumniOf": [{"@type": "CollegeOrUniversity", "name": b["where"]} for b in profile.get("before", []) if b["title"].startswith("PhD")],
          "sameAs": [x["url"] for x in profile["links"] if x["name"] != "Lab"]}
    works = [{"@type": "ScholarlyArticle", "headline": p["title"],
              "url": p["links"].get("arxiv") or next(iter(p["links"].values()), f"{SITE}/#{p['id']}"),
              "datePublished": str(p["preprint"]["date"] if p.get("preprint") else p["year"]),
              "author": [{"@id": SITE + "/#me", "@type": "Person", "name": a["name"]} if a["me"] else {"@type": "Person", "name": a["name"]} for a in p["byline"]]}
             for p in papers]
    text = json.dumps({"@context": "https://schema.org", "@graph": [me, *works]}, ensure_ascii=False, separators=(",", ":"))
    return text.replace("</", "<\\/")


def build():
    c, todo = content.load()
    if hashlib.sha256((LAYOUT / "js/scramble.js").read_bytes()).hexdigest() != SCRAMBLE:
        raise content.ContentError("layout/js/scramble.js has changed. It has to stay exactly as it is at jeffdonahue.com/scramble.js")
    profile, papers, today = c["profile"], c["papers"], dt.date.today()
    months_ago = lambda n: (today.year - n["day"].year) * 12 + today.month - n["day"].month
    credits = dict(re.findall(r"^- `([\w-]+)`: (.*)$", (ROOT / "spotlights/sound/README.md").read_text(), re.M))
    for s in (s for era in c["spotlights"].values() for s in era):       # each picture describes itself in its <title>
        svg = ROOT / f"spotlights/{s['animation']}.svg"
        content.need(svg.exists(), f"spotlights.yaml: {s['name']}: there is no spotlights/{s['animation']}.svg")
        title = re.search(r"<title[^>]*>(.*?)</title>", svg.read_text(), re.S)
        content.need(title, f"spotlights/{s['animation']}.svg needs a <title> that describes it")
        s["alt"] = html.unescape(title[1].strip())
        s["sound"] = f"spotlights/{s['animation']}.mp3" if svg.with_suffix(".mp3").exists() else None
        s["credit"] = credits.get(s["animation"]) if s["sound"] else None
    staff = [s | {"step": TUNE[i % len(TUNE)]} for i, s in enumerate(s for s in c["people"] if s["on_staff"])]
    commit = subprocess.run(["git", "log", "-1", "--format=%cs"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    about = html.unescape(re.sub(r"<[^>]+>", "", profile["about_html"][0]))                 # the first paragraph, for search results and shared links
    c |= {"site": SITE, "today": today, "description": about, "structured": structured_data(profile, papers, about),
          "staff": staff, "updated": dt.date.fromisoformat(commit or str(today)), "code": "https://github.com/chrisdonahue/chrisdonahue.github.io",
          "news_recent": [n for n in c["news"] if months_ago(n) < 4], "news_older": [n for n in c["news"] if 4 <= months_ago(n) <= 12],
          "paper_url": lambda id: next(iter(c["by_id"][id]["links"].values()), f"{SITE}/#{id}")}
    env = jinja2.Environment(loader=jinja2.FileSystemLoader(LAYOUT), autoescape=lambda name: "html" in name, undefined=jinja2.StrictUndefined, trim_blocks=True, lstrip_blocks=True)
    env.filters["md"] = lambda s: Markup(content.md.renderInline(s.strip()))
    env.filters["paper_links"] = lambda s: re.sub(r"\(paper:([\w-]+)\)", lambda m: f"({c['paper_url'](m[1])})", s)
    out = {"index.html": env.get_template("site.html.j2").render(**c), "AGENTS.md": env.get_template("agents.md.j2").render(**c)}

    taken = set()
    bib = {p["id"]: bibtex(p, c["venues"], taken) for p in papers}
    out |= {f"bib/{id}.bib": text for id, text in bib.items()}
    out["papers.bib"] = "\n".join(bib.values())
    out["CNAME"] = SITE.removeprefix("https://") + "\n"
    out["robots.txt"] = f"User-agent: *\nAllow: /\n\n# Robots that can read may prefer {SITE}/AGENTS.md\nSitemap: {SITE}/sitemap.xml\n"
    out["sitemap.xml"] = ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                          + "".join(f"  <url><loc>{SITE}{path}</loc><lastmod>{today}</lastmod></url>\n" for path in ("/", "/AGENTS.md")) + "</urlset>\n")
    for line in (LAYOUT / "redirects.txt").read_text().splitlines():     # addresses from the old site
        if line.strip() and not line.startswith("#"):
            content.need(len(line.split()) == 2, f"layout/redirects.txt: each line is an old address and a new one, not: {line}")
            old, new = line.split()
            content.need(not new.startswith("/#") or new[2:] in c["by_id"], f"layout/redirects.txt sends {old} to {new[2:]}, which is gone or hidden in papers.yaml. Point that line somewhere else, like /")
            out[f"{old.strip('/')}/index.html"] = f'<!doctype html><meta charset="utf-8"><title>Moved</title><link rel="canonical" href="{SITE}{new}"><meta http-equiv="refresh" content="0; url={new}"><a href="{new}">Moved here</a>\n'

    shutil.rmtree(DIST, ignore_errors=True)
    shutil.copytree(LAYOUT, DIST, ignore=shutil.ignore_patterns("*.j2", "redirects.txt", "gclef.svg", ".DS_Store", "*.md"))
    shutil.copytree(content.CONTENT / "people", DIST / "people", ignore=shutil.ignore_patterns(".DS_Store"))
    if (content.CONTENT / "files").exists():
        shutil.copytree(content.CONTENT / "files", DIST, dirs_exist_ok=True, ignore=shutil.ignore_patterns(".DS_Store"))
    shutil.copytree(ROOT / "spotlights", DIST / "spotlights", ignore=shutil.ignore_patterns("*.md", "sound", ".DS_Store"))
    for path, text in out.items():
        (DIST / path).parent.mkdir(parents=True, exist_ok=True)
        (DIST / path).write_text(text)
    drafts = sum(p.get("draft", False) for p in papers)
    return f"{len(papers)} papers ({drafts} with draft wording), {len(c['news'])} news items, {len(c['people'])} people", todo


def main():
    sys.stdout.reconfigure(line_buffering=True)
    try:
        summary, todo = build()
    except content.ContentError as e:
        sys.exit(f"\n{e}\n\nNothing was built.")
    if todo:
        print("Questions left in content/:", *todo, "", sep="\n  ")
    print(f"Built dist/ with {summary}.")
    if "--serve" in sys.argv:
        port = int(sys.argv[sys.argv.index("--port") + 1]) if "--port" in sys.argv else 8000
        handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=DIST)
        handler.func.extensions_map[".md"] = "text/plain; charset=utf-8"
        handler.func.log_message = lambda *a: None
        handler.func.end_headers = lambda self: (self.send_header("Cache-Control", "no-store"), http.server.BaseHTTPRequestHandler.end_headers(self))[1]
        with socket.socket() as probe:
            probe.settimeout(.3)
            taken = probe.connect_ex(("localhost", port)) == 0
        if taken:
            sys.exit(f"Something is already using port {port}. Is the site already open at http://localhost:{port}? If not, add --port 8001.")
        threading.Thread(target=http.server.ThreadingHTTPServer(("127.0.0.1", port), handler).serve_forever, daemon=True).start()
        print(f"http://localhost:{port}")
        stamp = lambda: {(f, f.stat().st_mtime) for d in ("content", "layout", "spotlights") for f in (ROOT / d).rglob("*") if f.is_file() and f.suffix != ".swp"}
        seen = stamp()
        while True:
            time.sleep(.5)
            if (now := stamp()) != seen:
                seen = now
                try:
                    summary, now_todo = build()
                    print("Rebuilt:", summary, *(q for q in now_todo if q not in todo), sep="\n  ")
                    todo = now_todo
                except content.ContentError as e:
                    print(f"\n{e}\n")
                except Exception as e:                                   # keep serving, whatever it was
                    print(f"\nThe build doesn't understand this ({type(e).__name__}: {e}). Undo the last change, or ask Claude.\n")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print()
