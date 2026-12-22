#!/usr/bin/env python3
"""
build.py - stamp shared partials (nav, footer, form, map, sticky CTA) into every
page's HTML, so the markup is in the HTML file itself instead of being injected
by JavaScript after load.

Why: non-Google crawlers and AI crawlers (GPTBot, ClaudeBot, PerplexityBot,
Bingbot, Meta, Amazonbot) generally do not run JavaScript. With JS injection,
the nav, footer, phone number, address and service-area links never reach them.

Copy this file into the site repo root. Python 3 standard library only. Its
output is plain static HTML the client can still edit by hand.

    python3 build.py            # stamp partials into every page
    python3 build.py --check    # change nothing; exit 1 if any page is stale

-- Layout ---------------------------------------------------------------------
    _partials/site.json         shared values: {"phone": "...", "bbb_url": null, ...}
    _partials/nav.html          one file per shared block
    _partials/footer.html
    index.html, about.html, services/roofing.html, ...

-- In a page ------------------------------------------------------------------
Put a marker where the block goes. The first build fills it in. Later builds
replace whatever is between the markers, so rebuilding is always safe:

    <!-- @partial nav -->
    ...generated, never edit by hand...
    <!-- @end nav -->

A bare `<!-- @partial nav -->` with no end marker is fine on a new page.

-- In a partial ---------------------------------------------------------------
    {{root}}        relative path to the site root: "" or "../" (nested pages);
                    "/" on 404.html, which is served at any missed URL
    {{year}}        current year
    {{any_key}}     a value from site.json. An unknown key stops the build.
    <!-- @if bbb_url --> ... <!-- @endif -->    kept only if the value is truthy
    <!-- @if !bbb_url --> ... <!-- @endif -->   kept only if it is falsy
    <!--# note -->  author note, removed from the output

Links in a partial that point at the page being built get aria-current="page",
so the nav and footer can style the current page in CSS.
"""
import argparse
import datetime
import json
import os
import posixpath
import re
import sys

PARTIALS_DIR = "_partials"
SKIP_DIRS = {"node_modules", ".git", ".vercel"}   # plus any dir starting with "_" or "."

START_RE = re.compile(r"<!--\s*@partial\s+([\w-]+)\s*-->")
IF_RE = re.compile(r"<!--\s*@if\s+(!?)([\w-]+)\s*-->(.*?)<!--\s*@endif\s*-->", re.S)
NOTE_RE = re.compile(r"[ \t]*<!--#.*?-->[ \t]*\n?", re.S)
VAR_RE = re.compile(r"\{\{\s*([\w-]+)\s*\}\}")
HREF_RE = re.compile(r'(<a\b[^>]*?\bhref=")([^"#?]*)([^"]*"[^>]*>)', re.I)


class BuildError(Exception):
    pass


def find_pages(root):
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = sorted(d for d in dirnames
                             if d not in SKIP_DIRS and not d.startswith(("_", ".")))
        for f in sorted(filenames):
            if f.endswith(".html") and not f.startswith("_"):
                yield os.path.relpath(os.path.join(dirpath, f), root).replace(os.sep, "/")


def load_partial(root, name, cache):
    if name not in cache:
        path = os.path.join(root, PARTIALS_DIR, name + ".html")
        if not os.path.isfile(path):
            raise BuildError("no partial named '%s' (expected %s)" % (name, path))
        with open(path, encoding="utf-8") as fh:
            cache[name] = fh.read()
    return cache[name]


def mark_current(html, page):
    """Add aria-current="page" to links in the partial that resolve to `page`."""
    here = posixpath.dirname(page)

    def same_page(href):
        if not href or re.match(r"^[a-z][a-z0-9+.-]*:|^//", href, re.I):
            return False                                   # external, tel:, mailto:
        target = posixpath.normpath(posixpath.join(here, href))
        if href.endswith("/") or target in (".", ""):
            target = posixpath.join(target, "index.html").lstrip("./") or "index.html"
        candidates = {target, target + ".html", posixpath.join(target, "index.html")}
        return page in candidates

    def repl(m):
        whole = m.group(0)
        if same_page(m.group(2)) and "aria-current" not in whole:
            return whole[:-1] + ' aria-current="page">'
        return whole

    return HREF_RE.sub(repl, html)


def render(name, template, data, page):
    depth = page.count("/")
    values = dict(data)
    # 404.html is served at whatever URL was missed (e.g. /services/nope), so
    # relative links would break there: give it root-absolute links instead.
    values["root"] = "/" if page == "404.html" else "../" * depth
    values["year"] = str(datetime.date.today().year)

    out = NOTE_RE.sub("", template)
    out = IF_RE.sub(lambda m: m.group(3) if bool(values.get(m.group(2))) != bool(m.group(1)) else "", out)

    missing = sorted({k for k in VAR_RE.findall(out) if k not in values})
    if missing:
        raise BuildError("partial '%s' uses %s, not defined in %s/site.json"
                         % (name, ", ".join("{{%s}}" % k for k in missing), PARTIALS_DIR))
    out = VAR_RE.sub(lambda m: "" if values[m.group(1)] is None else str(values[m.group(1)]), out)
    out = re.sub(r"\n[ \t]*(?=\n)", "", out)          # drop lines emptied by @if / notes
    return mark_current(out.strip("\n"), page)


def build_page(text, page, root, data, cache):
    """Return (new_text, [partial names used])."""
    out, used, pos = [], [], 0
    for m in START_RE.finditer(text):
        if m.start() < pos:
            continue                      # this start marker sat inside a block being replaced
        name = m.group(1)
        end_re = re.compile(r"<!--\s*@end\s+%s\s*-->" % re.escape(name))
        nxt = START_RE.search(text, m.end())
        end = end_re.search(text, m.end())
        if end and (nxt is None or end.start() < nxt.start()):
            resume = end.end()            # existing block: replace up to its end marker
        else:
            resume = m.end()              # bare marker: expand in place
        line_start = text.rfind("\n", 0, m.start()) + 1
        indent = re.match(r"[ \t]*", text[line_start:m.start()]).group(0)
        body = render(name, load_partial(root, name, cache), data, page)
        out.append(text[pos:m.start()])
        out.append("<!-- @partial %s -->\n%s\n%s<!-- @end %s -->" % (name, body, indent, name))
        used.append(name)
        pos = resume
    out.append(text[pos:])
    return "".join(out), used


def main():
    ap = argparse.ArgumentParser(description="Stamp _partials/*.html into every page.")
    ap.add_argument("--check", action="store_true",
                    help="change nothing; exit 1 if any page is out of date")
    ap.add_argument("--root", default=os.path.dirname(os.path.abspath(__file__)),
                    help="site root (default: the folder this script is in)")
    args = ap.parse_args()
    root = os.path.abspath(args.root)

    data_path = os.path.join(root, PARTIALS_DIR, "site.json")
    data = {}
    if os.path.isfile(data_path):
        with open(data_path, encoding="utf-8") as fh:
            data = json.load(fh)

    for key, val in sorted(data.items()):
        if isinstance(val, str) and re.fullmatch(r"\[.*\]", val.strip()):
            print("warning: site.json '%s' is still a placeholder: %s" % (key, val))

    cache, stale, changed, no_nav = {}, [], [], []
    try:
        for page in find_pages(root):
            path = os.path.join(root, page)
            with open(path, encoding="utf-8") as fh:
                text = fh.read()
            new, used = build_page(text, page, root, data, cache)
            if "nav" not in used:
                no_nav.append(page)
            if new != text:
                stale.append(page)
                if not args.check:
                    with open(path, "w", encoding="utf-8") as fh:
                        fh.write(new)
                    changed.append("%s  (%s)" % (page, ", ".join(used)))
    except BuildError as e:
        sys.exit("build.py: %s" % e)

    for page in no_nav:
        print("warning: %s has no <!-- @partial nav --> marker" % page)
    if args.check:
        if stale:
            print("out of date (run python3 build.py):\n  " + "\n  ".join(stale))
            sys.exit(1)
        print("all pages up to date")
    else:
        print(("updated %d page(s):\n  " % len(changed) + "\n  ".join(changed))
              if changed else "all pages already up to date")


if __name__ == "__main__":
    main()
