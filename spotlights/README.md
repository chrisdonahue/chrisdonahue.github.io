# The research pictures

One SVG file per project, each 6 to 10 seconds long. They have their own look and know nothing about the website, so they survive a redesign.

**The rules**

- One file, nothing external: no scripts, no web fonts, no images. `viewBox="0 0 640 400"`, and the picture brings its own background.
- As the file stands, it is a finished still that explains the idea by itself. That is what shows before anything moves, without JavaScript, and when someone prefers reduced motion.
- With `class="play"` on the root `<svg>`, it plays once. It starts and ends exactly on the still, so nothing jumps.
- Motion is CSS in the file's own `<style>`, under `svg.play`. Every animation runs for the same `var(--len)`, with no delay and one repeat. Timing lives in keyframe percentages. That keeps everything in step at any speed, which matters because the page fast-forwards a picture when someone moves on.
- Animate `transform`, `opacity`, `stroke-dashoffset` and `clip-path`. They are smooth everywhere.
- `<title>` describes the picture. The page uses it as the text for people who can't see it.
- Claims in a picture must be true. No made-up percentages.

**Sound**

A picture can have a sound track: `name.mp3` next to `name.svg`, exactly as long as `--len`. The page plays it only while someone watches that picture, from wherever the story is, and fades it when they look away. The track starts and ends in silence, sits around -23 LUFS, and follows the keyframes. Browsers keep a page silent until the first click, tap or key press, so the picture has to work without it. `sound/` holds how each one is made, and where the clips come from.

To add one: put `name.svg` here, then point to it with `animation: name` in `content/spotlights.yaml`.
