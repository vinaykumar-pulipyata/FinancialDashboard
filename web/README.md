# Website

An informational, static site about the app. Open `index.html` in a browser, or serve the folder: `python3 -m http.server -d web 8000`.

- `index.html`, `css/site.css`, `js/site.js`: the page (no build step, no framework).
- `css/fx.css`, `js/fx.js`: the creative layer, each effect in its own guarded block: the 3D clip carousel (all 14 clips), floating hero panels, the pixel storm (canvas), grid beams (CSS), the net worth rise (SVG), the six words as a deck of wide panels that is pulled open as you scroll (pinned when it fits the window, otherwise unfolding as it moves up the page), the install terminals, kinetic type, magnetic buttons and the chapter entrances. All of it is optional: without the script the page is a plain readable page, and `prefers-reduced-motion` gets the finished picture with nothing moving.
- `assets/video/`: one short clip per feature, recorded from the real dashboard on its demo data, each as WebM and MP4 (about 5 MB for all of them).
- `assets/posters/`: a still of each clip (the picture before a card turns over, and for reduced motion).
- `assets/fonts/`: Geist (text), Geist Mono (commands and figures) and Instrument Serif (the italic accent), all SIL Open Font License, self-hosted.
- `tools/record-clips.mjs`: re-records the clips after the app's look changes
  (`FFMPEG=/path/to/ffmpeg node web/tools/record-clips.mjs [scene ...]` from the project root; make new stills with `ffmpeg -ss 3 -i assets/video/X.mp4 -frames:v 1 assets/posters/X.webp` (WebP: about 57% smaller than JPEG at the same look)).
- `tools/check-site.mjs`: browser checks for the page, one part at a time (`layout WxH`, `menu WxH`, `story`, `carousel`, `deck`, `fx`, `motion`, `os`, `keyboard`, `files`). `carousel` and `fx` cover the effects: one clip playing at a time, keys, mouse drag and a real touch swipe, the copied command, reduced motion, and the page with scripting off.
- `project-overview.txt`: the written overview the page is based on.
- `brag-output/`: the launch video and its working files.
