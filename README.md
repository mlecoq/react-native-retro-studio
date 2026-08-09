# Retro Studio — give any video the look of another decade

VHS, Super 8, CRT, Game Boy: each era is **one SkSL shader** over the video
frame, tuned live with two sliders and burned in at export — with **Expo**,
**React Native Skia** and
[**@azzapp/react-native-skia-video**](https://github.com/AzzappApp/react-native-skia-video).
Part of the tutorial series after
[Island Studio](https://github.com/mlecoq/react-native-video-editor),
[Caption Studio](https://github.com/mlecoq/react-native-auto-captions),
[Wave Studio](https://github.com/mlecoq/react-native-music-visualizer),
[Frame Studio](https://github.com/mlecoq/react-native-frame-studio),
[Chroma Studio](https://github.com/mlecoq/react-native-chroma-key),
[Privacy Studio](https://github.com/mlecoq/react-native-privacy-studio) and
[Reframe Studio](https://github.com/mlecoq/react-native-reframe-studio) — and
the purest shader tutorial of them all: no analysis, no models, no waiting.

<p align="center"><em>Pick a video → tap an era → tune two knobs → export.</em></p>

## Features

- 📼 **VHS** — Y/C chroma bleed, per-line wobble, a tracking band crawling up
  the tape, head-switching tear, scanlines, washed-out blacks — plus a
  camcorder OSD ("PLAY ▶" and a tape counter) drawn as seven-segment
  characters from plain rects, zero fonts bundled
- 🎞 **Super 8** — gate weave quantized to 18fps, projector-lamp flicker,
  warm faded stock, film grain, one-frame dust specks, heavy vignette
- 📺 **CRT** — barrel distortion, RGB phosphor stripes, bloom into vertical
  neighbors, scanlines that follow the curved glass
- 🎮 **Game Boy** — chunky pixels, 4-level ordered dithering (2×2 Bayer as a
  closed form), the original DMG green palette
- 🎚 **Two live knobs per era** (intensity + tape wear / grain / curvature /
  pixel size) — shader uniforms driven through a shared value, so the filter
  answers under your finger without a single React render
- 📤 **Export** at the source's own size, audio kept, rendered by the *same*
  worklet as the preview

## Running it

```sh
npm install
npx expo prebuild
npx expo run:ios      # or: npx expo run:android
```

(Native modules — Expo Go won't work.)

## How it works

### The frame is a child shader

`drawFrame` cover-fits the video frame into a shader and hands it to the
era's SkSL as a **child** (`makeShaderWithChildren`), so the effect samples
the frame per output pixel — that's what lets VHS displace whole lines,
CRT bend the entire picture, and Game Boy resample it into fat pixels,
all without an intermediate surface
([`drawFrame.ts`](src/editor/drawFrame.ts)).

### Filters are data

Each era is a string of SkSL plus a name and one knob definition
([`filters.ts`](src/filters/filters.ts)). They all share the same uniforms
(`resolution`, `time`, `amount`, `param`), so switching era just compiles a
different string — cached per worklet runtime
([`skiaCache.ts`](src/editor/skiaCache.ts)), because compiled effects can't
hop between the preview and export runtimes but source strings can. Every
effect is resolution-relative, so the small preview and the full-size
export degrade identically.

### Time is a uniform

The tracking band crawls, the gate weaves, the lamp flickers, grain and
dust refresh — all of it is driven by the one `time` uniform `drawFrame`
already receives. Randomness is a `hash()` in the shader; Super 8 quantizes
time to 18fps first, because that's how the projector ran.

### The camcorder OSD costs no fonts

"PLAY ▶" and the tape counter are seven-segment characters built from plain
`drawRect` calls ([`osd.ts`](src/editor/osd.ts)) — period-correct, crisp at
any export size, and a nice reminder that not everything needs a glyph
atlas.

## Bundled assets

The sample is **AEGEAN**, a ~28s fictional epic-movie trailer generated for
this repo — letterboxed shots (a trireme in a storm, a colossus at dusk),
title cards, and a synthesized score. Fictional on purpose: a real studio
trailer couldn't ship in an open-source repo. Generated entirely offline —
see this repo's history.

Fonts (Poppins) under the [SIL OFL](assets/fonts/OFL.txt);
icons [Remix Icon](https://remixicon.com/) (Apache 2.0).

## Credits

Built on [@azzapp/react-native-skia-video](https://github.com/AzzappApp/react-native-skia-video)
([documentation](https://azzappapp.github.io/react-native-skia-video/)).

MIT — see [LICENSE](LICENSE).
