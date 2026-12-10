"""One-off helper (delete after use): put the CSS back to how it was BEFORE P0-4 (revert), or forward again (apply).
Only the style sheets are touched, every edit is an exact string swap with a check, and `status` shows which state they are in.
  python3 -I tools/visual/one-off/p0-4-toggle.py status|revert|apply
In the reverted state three Node tests (dark-theme, design-tokens, chart-palette) fail on purpose: run `apply` before testing."""
import sys, hashlib, pathlib
CSS = pathlib.Path("src/main/resources/static/css")

# (file, state AFTER P0-4, state BEFORE P0-4)
SWAPS = [
 ("tokens.css",
  """   Pinned by dark-theme.test.js and NOT redefined here: the dark card (#171d26: the chart colours were validated against that card)
   and the dark page (#05070a, the OLED black), the chart colours (charts.css), the heatmap steps and the series / axis / track colours (base.css). */""",
  """   Pinned by dark-theme.test.js and NOT redefined here: the dark page and card (#0f141a / #171d26: the chart colours were validated
   against that card), the chart colours (charts.css), the heatmap steps and the series / axis / track colours (base.css). */"""),
 ("tokens.css",
  """/* A small spring (at most 3% overshoot) for browsers that understand linear() easing; the others keep the cubic-bezier above. */
@supports (transition-timing-function: linear(0, 1)) {
    :root { --ease-spring: linear(0, 0.35 10%, 0.7 22%, 0.92 38%, 1.03 55%, 1.01 70%, 1); }
}

/* The dark theme, an OLED ladder: page #05070a, sunken #0d1218, card #171d26, raised #1e2631 (lighter is nearer). --color-surface is the
   plane the dark chart colours were validated against: do not change it without running the data-viz validator again
   (dark-theme.test.js checks). The page is darker than the card on purpose; it only raises the chart colours' contrast. */""",
  """/* The dark theme. --color-bg and --color-surface are the values the dark chart colours were validated against: do not change them
   without running the data-viz validator again (dark-theme.test.js checks). */"""),
 ("tokens.css", "    --color-bg: #05070a;", "    --color-bg: #0f141a;"),
 ("tokens.css", "    --color-surface-sunken: #0d1218;", "    --color-surface-sunken: #0b1015;"),
 ("tokens.css",
  """    /* Motion: the one set (DESIGN.md "Motion" says what each is for). Everything that moves sits inside prefers-reduced-motion:
       no-preference (css/motion.css and the panel files). */
    --dur-instant: 0ms;
    --dur-fast: 120ms;                        /* hover, press, toggle, focus */
    --dur-base: 200ms;                        /* a state change, a menu, a tab */
    --dur-enter: 320ms;                       /* a card, section or view arriving, a dialog opening */
    --dur-exit: 160ms;                        /* anything leaving */
    --dur-sheet: 320ms;                       /* a drawer or sheet */
    --dur-hero: 700ms;                        /* the hero reveal and a chart's first draw-in */
    --ease-out: cubic-bezier(0.2, 0.8, 0.2, 1);   /* arriving and settling */
    --ease-in: cubic-bezier(0.4, 0, 1, 1);        /* leaving */
    --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
    --ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);
    --ease-spring: cubic-bezier(0.2, 0.8, 0.2, 1);   /* press release and the completion pulse; a real spring where linear() exists, below */
""",
  """    /* Motion: durations and the two curves css/motion.css does not already define (it keeps --motion-* and --ease-out). */
    --dur-fast: 120ms;
    --dur-base: 180ms;
    --dur-sheet: 280ms;
    --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
    --ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);
"""),
 ("motion.css",
  """/* Motion: the small animations that are not tied to one panel (dialogs, press feedback, rows rising in). The timing is the
   one set in tokens.css (--dur-*, --ease-*). Everything that moves sits inside prefers-reduced-motion: no-preference, so
   nothing moves for a person who asked for less. The chart and bar animations stay in their own files and use the same
   timing where they can. */
""",
  """/* Motion: the shared timing, and the small animations that are not tied to one panel (dialogs, press feedback, rows
   rising in). Everything that moves sits inside prefers-reduced-motion: no-preference, so nothing moves for a person who
   asked for less. The chart and bar animations stay in their own files and use the same timing where they can. */

:root {
    --motion-fast: .12s;
    --motion-base: .2s;
    --motion-slow: .5s;
    --ease-out: cubic-bezier(.2, .8, .2, 1);
}
"""),
 ("motion.css", "var(--dur-fast)", "var(--motion-fast)"),
 ("motion.css", "var(--dur-base)", "var(--motion-base)"),
 ("motion.css", "var(--dur-enter)", "var(--motion-slow)"),
 ("header-menu.css", "var(--dur-base)", "var(--motion-base, 200ms)"),
 ("calendar.css", "var(--dur-fast)", "var(--motion-fast, .15s)"),
 ("charts.css",
  """/* Dark theme: the same hues stepped for the dark surface (#171d26). Slots 0 to 4 are pinned by dark-theme.test.js. The dataviz validator
   passes every check for all twelve in order, on adjacent slots (lightness band, chroma, colour-blind separation, normal-vision
   separation, contrast >= 3:1); slots 7 to 11 were re-stepped on 2026-12-08 because the earlier ones failed (a too light lime, two
   greys, a brown and red pair). Not every PAIR of twelve hues can be told apart, so a category is never identified by colour alone
   (DESIGN.md "Financial Visualisation": name, table and, when built, patterns). */""",
  """/* Dark theme: the same five hues stepped for the dark surface (#171d26). The dataviz validator passes all of its checks for
   these five in order (lightness band, chroma, colour-blind separation, normal-vision separation, contrast >= 3:1). */"""),
 ("charts.css", "--s7: #73a40a; --s8: #ac5d13; --s9: #cc206f; --s10: #5f5dce; --s11: #a75e8a;", "--s7: #7aa81a; --s8: #b0764a; --s9: #e0504f; --s10: #6a74e0; --s11: #7a889b;"),
 ("charts.css", "--s8: #bb6883; --s9: #b71d00; --s10: #404dd8; --s11: #844a83;", "--s8: #a8643a; --s9: #e03a3a; --s10: #4f5bd5; --s11: #5d6b7e;"),
]
# motion.css swaps are plain replace-all; the rest must match exactly once (charts.css dark slots appear twice)
ALL = {("motion.css","var(--dur-fast)"),("motion.css","var(--dur-base)"),("motion.css","var(--dur-enter)"),
       ("header-menu.css","var(--dur-base)"),("charts.css","--s7: #73a40a; --s8: #ac5d13; --s9: #cc206f; --s10: #5f5dce; --s11: #a75e8a;")}
FILES = sorted({f for f,_,_ in SWAPS})

def digest():
    return {f: hashlib.sha256((CSS/f).read_bytes()).hexdigest()[:12] for f in FILES}

def run(direction):
    text = {f: (CSS/f).read_text(encoding="utf-8") for f in FILES}
    # the order matters when reverting the motion.css header (the :root block comes back with the header)
    for f, after, before in SWAPS:
        old, new = (after, before) if direction == "revert" else (before, after)
        n = text[f].count(old)
        if n == 0 and text[f].count(new) > 0 and (f, after) not in ALL: raise SystemExit(f"{f}: already in the {direction}ed state? (looked for: {old[:50]!r})")
        want = None if (f, after) in ALL else 1
        if (want is not None and n != want) or n == 0: raise SystemExit(f"{f}: expected {want or 'some'} match(es), found {n} for {old[:60]!r}")
        text[f] = text[f].replace(old, new)
    for f in FILES: (CSS/f).write_text(text[f], encoding="utf-8")

def state():
    t = (CSS/"tokens.css").read_text(encoding="utf-8")
    return "AFTER P0-4 (new)" if "--color-bg: #05070a;" in t else "BEFORE P0-4 (old)" if "--color-bg: #0f141a;" in t else "unknown"

cmd = sys.argv[1] if len(sys.argv) > 1 else "status"
if cmd == "status": print(state(), digest())
elif cmd in ("revert", "apply"):
    if (cmd == "revert") != (state().startswith("AFTER")): raise SystemExit(f"state is {state()}: nothing to {cmd}")
    run(cmd); print("done:", state(), digest())
else: raise SystemExit("usage: status | revert | apply")
