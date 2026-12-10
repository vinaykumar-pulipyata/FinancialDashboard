#!/usr/bin/env python3
"""One-off: give the Color theme every Dark/Light-scoped refinement (the "Color parity" step).
For each CSS rule whose selector list has a part that starts with :root[data-theme="light"], add the same part for :root[data-theme="color"] (Color is a
light theme: it takes Light's recipe, and its own tokens in color-theme.css supply its colours). `:root:is([data-theme="dark"], [data-theme="light"])` gains
[data-theme="color"], and the `:root:not([data-theme="color"])` guards of the surface tiers are dropped. Selectors about the red + (.cal-add) are left alone:
Color keeps its red add button. Prints how many rules changed per file."""
import re, sys, pathlib

ROOT = pathlib.Path(sys.argv[1])
SKIP = {"tokens.css", "color-theme.css", "fonts.css"}
LIGHT = '[data-theme="light"]'
COLOR = '[data-theme="color"]'

def split_top(text):
    parts, depth, cur, quote = [], 0, [], None
    for ch in text:
        if quote:
            cur.append(ch)
            if ch == quote: quote = None
            continue
        if ch in "\"'":
            quote = ch; cur.append(ch); continue
        if ch in "([": depth += 1
        elif ch in ")]": depth -= 1
        if ch == "," and depth == 0:
            parts.append("".join(cur)); cur = []
        else:
            cur.append(ch)
    parts.append("".join(cur))
    return parts

def convert(selector_text):
    """Returns the new selector list, or None when nothing changes."""
    parts = split_top(selector_text)
    seen = {p.strip() for p in parts}
    out, changed = [], False
    for part in parts:
        core, trail = part.rstrip(), part[len(part.rstrip()):]
        lead = part[:len(part) - len(part.lstrip())]
        p = core.strip()
        if ".cal-add" in p:
            out.append(part); continue
        # a) :root:is([data-theme="dark"], [data-theme="light"]) -> also Color
        if ':is([data-theme="dark"], [data-theme="light"])' in p:
            out.append(part.replace(':is([data-theme="dark"], [data-theme="light"])', ':is([data-theme="dark"], [data-theme="light"], [data-theme="color"])'))
            changed = True
            continue
        # b) the guards of the surface tiers
        if ':root:not([data-theme="color"])' in p:
            out.append(part.replace(':root:not([data-theme="color"])', ':root'))
            changed = True
            continue
        # c) a Light selector gets its Color twin right after it (same spacing as its neighbours; any trailing space stays at the end)
        if p.startswith(':root' + LIGHT):
            twin = p.replace(LIGHT, COLOR, 1)
            if twin not in seen:
                sep = lead if "\n" in lead else " "
                out.append(core + "," + sep + twin + trail)
                seen.add(twin)
                changed = True
                continue
        out.append(part)
    return (",".join(out)) if changed else None

def process(css):
    out, i, n, boundary, changed = [], 0, len(css), 0, 0
    last = 0
    while i < n:
        ch = css[i]
        if css.startswith("/*", i):
            j = css.find("*/", i + 2)
            i = n if j < 0 else j + 2
            continue
        if ch in "\"'":
            j = i + 1
            while j < n and css[j] != ch:
                j += 2 if css[j] == "\\" else 1
            i = j + 1
            continue
        if ch == "{":
            prelude = css[boundary:i]
            # skip leading whitespace and comments
            k = 0
            while True:
                m = re.match(r"\s+", prelude[k:])
                if m: k += m.end(); continue
                if prelude[k:k + 2] == "/*":
                    e = prelude.find("*/", k + 2)
                    k = len(prelude) if e < 0 else e + 2
                    continue
                break
            head, selector = prelude[:k], prelude[k:]
            if selector and not selector.startswith("@"):
                new = convert(selector)
                if new is not None:
                    out.append(css[last:boundary] + head + new)
                    last = i
                    changed += 1
            boundary = i + 1
        elif ch in "};":
            boundary = i + 1
        i += 1
    out.append(css[last:])
    return "".join(out), changed

total = 0
for path in sorted(ROOT.glob("*.css")):
    if path.name in SKIP:
        continue
    text = path.read_text(encoding="utf8")
    new, changed = process(text)
    if changed:
        path.write_text(new, encoding="utf8")
        print(f"{path.name:22} {changed:3} rules")
        total += changed
print("total", total)
