"""Reads content/ and checks it. Everything the views need comes out of load()."""
import datetime as dt
import difflib
import re
from pathlib import Path

import yaml
from markdown_it import MarkdownIt

CONTENT = Path(__file__).parent.parent / "content"
ME = "Chris Donahue"
TAGS = ["MIR", "AI", "HCI", "DSP", "Society"]
TYPES = ["conference", "journal", "workshop"]
KINDS = ["phd", "masters", "visitor", "undergrad", "collaborator_mentee", "collaborator"]
ERAS = ["recent", "formative"]
LONG = 20                                            # author lists longer than this are shortened on the page
NEWS_TYPES = "paper preprint award press release talk funding people teaching service milestone book personal".split()
NEWS_LINE = re.compile(r"^- (\d{4}-\d{2}(?:-\d{2})?) (\w+): (.+?)\s*(?:<!--\s*(.*?)\s*-->)?$")
PAPER_KEYS = set("id title authors gist tags preprint published links summary draft check hide".split())
PERSON_KEYS = set("name short kind active start end url photo filter".split())
LINK_NAMES = {"pdf": "PDF", "arxiv": "arXiv", "paper": "Paper", "project": "Project", "demo": "Demo", "code": "Code", "data": "Data", "model": "Model",
              "video": "Video", "slides": "Slides", "poster": "Poster", "blog": "Blog"}

md = MarkdownIt("commonmark", {"typographer": True, "html": False}).enable(["replacements", "smartquotes"])

FIELDS = PAPER_KEYS | PERSON_KEYS | set(LINK_NAMES) | set("venue year type submitted track honor arxiv date submissions accepted rate".split())


class ContentError(Exception):
    """Something in content/ needs fixing. The message says where."""


def need(ok, message):
    if not ok:
        raise ContentError(message)


class Loader(yaml.SafeLoader):
    """YAML, minus two ways it quietly loses what someone typed."""

    def construct_yaml_timestamp(self, node):
        try:
            return super().construct_yaml_timestamp(node)
        except ValueError as e:
            raise yaml.MarkedYAMLError(problem=f"{node.value} isn't a real date ({e})", problem_mark=node.start_mark) from None

    def construct_mapping(self, node, deep=False):
        # {honor: Oral, Best paper} means an honor with a comma in it, not a second field called "Best paper".
        pairs = []
        for key, value in node.value:
            text, start, end = key.start_mark.buffer, key.start_mark.pointer, value.start_mark.pointer
            before = pairs[-1][1] if pairs else None
            plain = isinstance(before, yaml.ScalarNode) and isinstance(key, yaml.ScalarNode) and not before.style and not key.style
            if node.flow_style and plain and value.value == "" and ":" not in text[start:end]:
                word = re.match(r"\w*", key.value)[0]
                if word in FIELDS:                      # {honor: Oral, track Creative AI}
                    raise yaml.MarkedYAMLError(problem=f"is a colon missing after {word}? If not, put the whole value in quotes", problem_mark=key.start_mark)
                whole = " ".join(re.sub(r"\s#.*", "", text[before.start_mark.pointer:key.end_mark.pointer]).split())
                pairs[-1] = pairs[-1][0], yaml.ScalarNode("tag:yaml.org,2002:str", whole, before.start_mark, key.end_mark)
            else:
                pairs.append((key, value))
        node.value = pairs
        # A field that is there twice is a mistake. Plain YAML lets the last one win.
        seen = set()
        for key, _ in node.value:
            if not isinstance(key, yaml.ScalarNode):
                raise yaml.MarkedYAMLError(problem="there are brackets here where a name should be", problem_mark=key.start_mark)
            if key.value in seen:
                raise yaml.MarkedYAMLError(problem=f"{key.value} is here twice. If a new entry starts here, its first line needs a '- ' in front", problem_mark=key.start_mark)
            seen.add(key.value)
        return super().construct_mapping(node, deep)


Loader.add_constructor("tag:yaml.org,2002:timestamp", Loader.construct_yaml_timestamp)


def read(name, kind):
    try:
        text = (CONTENT / name).read_text("utf-8")
        lost = re.search(r"^ {0,2}(?:- )?(title|authors|gist|name|short|tagline|goal|about|bio|check): (?![\"'|>{\[]).*?\S (#\S.*)", text, re.M)
        need(not lost, lost and f"{name}: put this {lost[1]} in quotes, or everything from the # on is lost\n  {lost[0].strip()}")
        data = yaml.load(text, Loader)
    except (yaml.YAMLError, ValueError) as e:
        raise ContentError(f"{name}: {e}".replace(' in "<unicode string>",', "")) from None
    need(isinstance(data, kind) and data, f"{name}: this file is empty, or not laid out like its header says")
    return data


def fields(where, entry, needed, optional=()):
    """An entry has every name it needs, filled in, and none we don't know."""
    need(isinstance(entry, dict), f"{where}: this should be a list of names and values, like {{{', '.join(needed)}}}")
    odd, missing = set(entry) - {*needed, *optional}, [k for k in needed if entry.get(k) in (None, "", [])]
    need(not odd, f"{where}: don't know {', '.join(map(str, odd))}. It can have {', '.join([*needed, *sorted(set(optional) - set(needed))])}")
    need(not missing, f"{where}: needs {', '.join(missing)}")


def web(where, *urls):
    for url in urls:
        need(url is None or str(url).startswith(("https://", "http://")), f"{where}: {url} should start with https://")


def load_people():
    people = read("people.yaml", list)
    for i, s in enumerate(people):
        where = f"people.yaml: {isinstance(s, dict) and s.get('name') or f'entry {i + 1}'}"
        mentee = not isinstance(s, dict) or s.get("kind") != "collaborator"
        fields(where, s, ["name", "kind", *(["short", "active", "start"] if mentee else [])], PERSON_KEYS if mentee else ["photo", "url"])
        s.setdefault("short", s["name"])
        s.setdefault("active", False)
        for k in ("name", "short", "photo"):
            need(isinstance(s.get(k) or "", str), f"{where}: put the {k} in quotes")
        web(where, s.get("url"))
        need(s["kind"] in KINDS, f"{where}: kind is one of {', '.join(KINDS)}")
        for k in ("active", "filter"):
            need(isinstance(s.get(k, True), bool), f"{where}: {k} is true or false")
        for k in ("start", "end"):
            need(re.fullmatch(r"20\d\d(-(0[1-9]|1[0-2]))?", str(s.get(k, 2000))), f"{where}: {k} is a year, or a month like 2025-08")
        need(not (s["active"] and "end" in s), f"{where}: has an end, so active should be false")
        need(str(s.get("start", 2000)) <= str(s.get("end", 9999)) or str(s["start"])[:4] == str(s["end"]), f"{where}: ends before it starts")
        need(not s.get("photo") or (CONTENT / "people" / s["photo"]).exists(), f"{where}: no picture at content/people/{s.get('photo')}")
        s["photo"], s["url"], s["filter"] = s.get("photo"), s.get("url"), s.get("filter", False)
        s["key"] = re.sub(r"\W+", "-", s["short"].lower())
        s["on_staff"], s["mentee"] = s["kind"] == "phd" and s["active"], mentee
    need(len({s["name"] for s in people}) == len(people), "people.yaml: the same name is here twice")
    need(len({s["key"] for s in people}) == len(people), "people.yaml: two people have the same short name")
    return people


def load_venues():
    venues = {}
    for i, v in enumerate(read("venues.yaml", list)):
        where = f"venues.yaml: {isinstance(v, dict) and v.get('short') or f'entry {i + 1}'}"
        fields(where, v, ["short", "name", "type"], ["acceptance"])
        for k in ("short", "name"):
            need(isinstance(v[k], str), f"{where}: put the {k} in quotes")
        need(v["short"] not in venues, f"{where}: this venue is here twice")
        venues[v["short"]] = v
        need(v["type"] in TYPES, f"{where}: type is one of {', '.join(TYPES)}")
        years = v.get("acceptance") or {}
        need(isinstance(years, dict), f"{where}: acceptance goes by year, like 2026: {{submissions: 200, accepted: 50}}")
        for year, n in years.items():
            need(isinstance(year, int) and 1900 < year < 2100, f"{where}: acceptance goes by year, and {year} isn't one")
            need(isinstance(n, dict) and n, f"{where} {year}: write {{submissions: 200, accepted: 50}}, or {{rate: 25%}}")
            fields(f"{where} {year}", n, [], ["submissions", "accepted", "rate"])
            for k in {"submissions", "accepted"} & set(n):
                need(type(n[k]) is int and n[k] > 0, f"{where} {year}: {k} is a whole number without a comma, like 1250")
            need(n.get("accepted", 0) <= n.get("submissions", 1e9), f"{where} {year}: more accepted than submitted")
            need(re.fullmatch(r"\d\d?(\.\d+)?%", str(n.get("rate", "1%"))), f"{where} {year}: rate is a percentage, like 25% or 25.3%")
            need(len(n) < 3, f"{where} {year}: leave out the rate, because the two numbers give it")
    return venues


def shorten(byline):
    """A very long author list keeps whoever led it, me, people I mentored and the last. In between go the numbers left out."""
    if len(byline) <= LONG:
        return byline
    keep = [i for i, a in enumerate(byline) if i == len(byline) - 1 or a["lead"] or a["me"] or a["person"] and a["person"]["mentee"]]
    shown = []
    for i, after in zip(keep, [*keep[1:], None]):
        shown.append(byline[i])
        if after and after - i == 2:
            shown.append(byline[i + 1])              # "1 other author" is longer than most names
        elif after and after - i > 2:
            shown.append({"more": after - i - 1, "mark": ""})
    return shown


def load_papers(people, venues, me):
    by_name, papers, todo = {s["name"]: s for s in people}, [], []
    ids, ids_arxiv, titles = set(), {}, {}
    for i, p in enumerate(read("papers.yaml", list)):
        where = f"papers.yaml: {p.get('id') if isinstance(p, dict) and p.get('id') else f'entry {i + 1}'}"
        fields(where, p, ["id", "title", "authors", "tags"], PAPER_KEYS)
        for k in ("id", "title", "authors", "gist", "summary"):
            need(isinstance(p.get(k) or "", str), f"{where}: put the {k} in quotes")
        for k in ("draft", "hide"):
            need(isinstance(p.get(k, True), bool), f"{where}: {k} is true, or delete the line")
        need(re.fullmatch(r"[\w-]+", p["id"]), f"{where}: an id is letters, numbers and hyphens")
        need(p["id"] not in ids, f"{where}: this id is used twice")
        plain = re.sub(r"\W+", " ", p["title"].lower()).strip()
        need(plain not in titles, f"{where}: this title is already here, as {titles.get(plain)}")
        titles[plain] = p["id"]
        ids.add(p["id"])
        if p.get("check"):
            todo.append(f"{p['id']}: {p['check']}")
        if p.get("hide"):
            continue
        pre, pub = p.get("preprint"), p.get("published")
        need(pre or pub, f"{where}: needs a preprint or published block")
        need(isinstance(p["tags"], list) and set(p["tags"]) <= set(TAGS), f"{where}: tags are any of {', '.join(TAGS)}")
        if pre:
            fields(f"{where}: preprint", pre, ["arxiv", "date"])
            need(isinstance(pre["arxiv"], str), f"{where}: put the arxiv id in quotes")
            need(re.fullmatch(r"(0\d|1[0-4])\d\d\.\d{4}|(1[5-9]|[2-9]\d)\d\d\.\d{5}", pre["arxiv"]), f"{where}: {pre['arxiv']} isn't an arXiv id like 2607.01849")
            need(pre["arxiv"] not in ids_arxiv, f"{where}: arXiv {pre['arxiv']} is already here, as {ids_arxiv.get(pre['arxiv'])}")
            ids_arxiv[pre["arxiv"]] = p["id"]
            need(isinstance(pre.get("date"), dt.date), f"{where}: preprint needs a date like 2026-07-02")
        if pub:
            fields(f"{where}: published", pub, ["venue", "year"], ["submitted", "track", "honor"])
            need(pub["venue"] in venues, f"{where}: add {pub['venue']} to venues.yaml")
            need(isinstance(pub["year"], int), f"{where}: year is a number like 2026")
            if "submitted" in pub:
                need(isinstance(pub["submitted"], dt.date), f"{where}: submitted is a date like 2026-01-28")
                need(0 <= pub["year"] - pub["submitted"].year <= 3, f"{where}: submitted {pub['submitted']} doesn't fit with {pub['year']}")
            elif venues[pub["venue"]]["type"] != "journal" or not pre:      # journals rarely say, but every paper needs a date to sort by
                todo.append(f"{p['id']}: no submitted date for {pub['venue']} {pub['year']}")
        p["venue"] = pub["venue"] if pub else "Preprint"
        p["type"] = venues[pub["venue"]]["type"] if pub else "preprint"
        p["year"] = pub["year"] if pub else pre["date"].year
        dates = [pre and pre["date"], pub and pub.get("submitted")]
        p["first"] = min((d for d in dates if d), default=dt.date(p["year"], 1, 1))      # when the world, or a reviewer, first saw it
        p["honor"], p["track"] = (pub or {}).get("honor"), (pub or {}).get("track")
        p["gist"] = p.get("gist") or p["title"]
        p["summary"] = (p.get("summary") or "").strip()

        p["byline"] = []                             # one {name, marks, me, person} per author, in order
        need("†" not in p["authors"] and "..." not in p["authors"], f"{where}: list every author, with ** for equal senior. The page adds the dagger and shortens long lists")
        for a in p["authors"].split(","):
            name, stars = re.fullmatch(r"(.*?)\s*(\**)", " ".join(a.split())).groups()
            need("*" not in name, f"{where}: in {a.strip()}, the stars go after the whole name, like Lynn Ye*")
            need(len(stars) <= 2, f"{where}: {a.strip()} has too many stars. * is equal first, ** is equal senior")
            p["byline"].append({"name": name, "mark": ["", "*", "†"][len(stars)], "me": name == ME, "person": by_name.get(name)})
        need(any(a["me"] for a in p["byline"]), f"{where}: {ME} isn't among the authors")
        for a in p["byline"]:
            close = difflib.get_close_matches(a["name"], by_name, 1, .85)
            if close and not a["person"]:
                todo.append(f"{p['id']}: is {a['name']} the same person as {close[0]} in people.yaml?")
        first_equal = p["byline"][0]["mark"] == "*"
        p["people"] = [a["person"] for a in p["byline"] if a["person"]]
        for i, a in enumerate(p["byline"]):
            a["lead"] = i == 0 or first_equal and a["mark"] == "*"
        # The faces next to it: whoever led it, with a stand-in for people I have no picture of, and then others I mentored. Of those, a collaborator_mentee needs a picture.
        p["leads"] = [me if a["me"] else a["person"] or {"name": a["name"], "photo": None, "url": None} for a in p["byline"] if a["lead"]]
        p["helpers"] = [a["person"] for a in p["byline"] if not a["lead"] and a["person"] and a["person"]["mentee"] and (a["person"]["kind"] != "collaborator_mentee" or a["person"]["photo"])]
        p["authors_shown"] = shorten(p["byline"])

        need(all(a["name"] for a in p["byline"]), f"{where}: there's an extra comma in authors")
        links = p.get("links") or {}
        need(isinstance(links, dict), f"{where}: links go one per line, like  code: https://...")
        need(set(links) <= set(LINK_NAMES), f"{where}: don't know the link {', '.join(set(links) - set(LINK_NAMES))}. Links are any of {', '.join(LINK_NAMES)}")
        web(where, *(v or "an empty link" for v in links.values()))
        if "pdf" not in links:
            todo.append(f"{p['id']}: no pdf link")
        if pre:
            pdf = f"https://arxiv.org/pdf/{pre['arxiv']}"
            need(links.get("pdf", pdf) == pdf, f"{where}: this paper is on arXiv, so its pdf link is {pdf}")
            links = {"pdf": pdf, "arxiv": f"https://arxiv.org/abs/{pre['arxiv']}"} | links
        p["links"] = links                           # in the order they have in the file
        papers.append(p)
    papers.sort(key=lambda p: p["first"], reverse=True)              # on the same day, the file's order holds
    return papers, ids, todo


def load_news(papers, all_ids):
    shown, items, todo = {p["id"] for p in papers}, [], []
    try:
        text = (CONTENT / "news.md").read_text("utf-8")
    except UnicodeDecodeError as e:
        raise ContentError(f"news.md: save this file as UTF-8 ({e.reason})") from None
    need("\n---\n" in text, "news.md: the --- line between the instructions and the news is missing")
    first = text[: text.index("\n---\n")].count("\n") + 3
    for n, line in enumerate(text.split("\n---\n", 1)[1].splitlines(), first - 1):
        if not line.strip():
            continue
        m = NEWS_LINE.match(line)
        need(m, f"news.md line {n}: can't read this\n  {line}\n  It should look like:  - 2026-10-22 press: What happened.")
        need("<!--" not in m[3] + (m[4] or ""), f"news.md line {n}: this needs some text, then at most one note at the very end, like  <!-- note -->\n  {line}")
        need(m[2] in NEWS_TYPES, f"news.md line {n}: {m[2]} isn't a type. Use one of {', '.join(NEWS_TYPES)}")
        if m[4]:
            todo.append(f"news {m[1]}: {m[4]}")
        for id in re.findall(r"\(paper:([\w-]+)\)", m[3]):
            need(id in all_ids, f"news.md line {n}: there is no paper called {id}")
            need(id in shown, f"news.md line {n}: {id} is hidden in papers.yaml")
        try:
            day = dt.date(int(m[1][:4]), int(m[1][5:7]), int(m[1][8:10] or 1))
        except ValueError:
            raise ContentError(f"news.md line {n}: {m[1]} isn't a real date") from None
        linked = re.sub(r"\(paper:([\w-]+)\)", r"(#\1)", m[3])
        html = md.renderInline(linked)
        need("](" not in html and all(h.startswith(("#", "http://", "https://")) for h in re.findall(r'href="([^"]*)"', html)), f"news.md line {n}: a link here is broken\n  {line}")
        items.append({"date": m[1], "month": day.strftime("%b %Y"), "type": m[2], "source": m[3], "html": html})
    items.sort(key=lambda n: n["date"], reverse=True)
    return items, todo


def load():
    """All of content/, checked, with the relationships between files worked out."""
    venues, people = load_venues(), load_people()
    profile, projects = read("profile.yaml", dict), read("spotlights.yaml", list)
    fields("profile.yaml", profile, ["name", "photo", "goal", "roles", "lab", "about", "bio", "links", "email"], ["values", "before"])
    for k in ("about", "bio"):
        need(isinstance(profile[k], str) and profile[k].strip(), f"profile.yaml: {k} is text, like  {k}: |  with the words indented below it")
        web(f"profile.yaml: {k}", *re.findall(r'href="([^"]*)"', md.render(profile[k])))
    papers, ids, todo = load_papers(people, venues, {"name": profile["name"], "photo": profile["photo"], "url": None})
    news, news_todo = load_news(papers, ids)
    for x in profile["roles"]:
        fields("profile.yaml: roles", x, ["title", "where", "unit", "url", "since"])
    for x in profile.get("before") or []:
        fields("profile.yaml: before", x, ["title", "where", "since", "until"])
    fields("profile.yaml: lab", profile["lab"], ["name", "long", "url"])
    fields("profile.yaml: email", profile["email"], ["scrambled", "order"])
    for x in profile["links"]:
        fields("profile.yaml: links", x, ["name", "url"])
    web("profile.yaml", *(x["url"] for x in [*profile["roles"], *profile["links"], profile["lab"]]))
    need((CONTENT / "people" / profile["photo"]).exists(), f"profile.yaml: no picture at content/people/{profile['photo']}")
    by_id = {p["id"]: p for p in papers}
    for s in people:
        s["papers"] = sum(s in p["people"] for p in papers)
        if s["filter"] and not s["papers"]:
            todo.append(f"people.yaml: {s['name']} has a filter button but no papers. Is the name spelled like it is on the papers?")
    for i, s in enumerate(projects):
        where = f"spotlights.yaml: {isinstance(s, dict) and s.get('name') or f'entry {i + 1}'}"
        fields(where, s, ["name", "tagline", "era", "papers", "animation"])
        need(s["era"] in ERAS, f"{where}: era is {' or '.join(ERAS)}")
        need(isinstance(s["papers"], list), f"{where}: papers is a list of ids, like [{s['papers']}]")
        need(set(s["papers"]) <= set(by_id), f"{where}: {', '.join(set(s['papers']) - set(by_id))} is gone or hidden in papers.yaml")
    spotlights = {era: [s for s in projects if s["era"] == era] for era in ERAS}
    for era, some in spotlights.items():
        need(some, f"spotlights.yaml: there is no {era} project")
    profile["about_html"] = [md.renderInline(x.replace("\n", " ")) for x in profile["about"].strip().split("\n\n")]
    return {"profile": profile, "people": people, "papers": papers, "by_id": by_id, "news": news, "spotlights": spotlights,
            "venues": venues, "tags": TAGS, "types": TYPES, "link_names": LINK_NAMES}, todo + news_todo
