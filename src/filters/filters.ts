/**
 * The filters ARE the app: each era is one SkSL shader over the video frame
 * (handed in as a child shader, cover-fitted by drawFrame). They all share
 * the same uniforms —
 *
 *   uniform shader video;      the current frame
 *   uniform float2 resolution; canvas size in pixels
 *   uniform float  time;       playback seconds (drives wobble/grain/flicker)
 *   uniform float  amount;     master intensity, 0..1
 *   uniform float  param;      one era-specific knob, 0..1
 *
 * — so switching era is just compiling a different string (cached per
 * worklet runtime, see skiaCache.ts). Every effect is resolution-relative
 * where it matters, so the small preview and the full-size export degrade
 * identically.
 */

export type FilterParam = {
  label: string;
  default: number;
};

export type RetroFilter = {
  id: string;
  name: string;
  tagline: string;
  sksl: string | null;
  param: FilterParam;
  /** Draw the camcorder on-screen display on top (see osd.ts). */
  osd?: boolean;
};

/** Shared helpers prepended to every shader. */
const COMMON = `
uniform shader video;
uniform float2 resolution;
uniform float time;
uniform float amount;
uniform float param;

float hash(float2 p) {
  return fract(sin(dot(p, float2(127.1, 311.7))) * 43758.5453);
}
`;

/**
 * VHS — a worn tape: the luma wobbles, the chroma arrives late (Y/C
 * separation smears red/blue sideways), a tracking band crawls up the
 * frame dragging the picture with it, the head switch chews the last
 * lines, and everything is washed out under scanlines and tape noise.
 * `param` is how badly the tape has aged.
 */
const VHS = `${COMMON}
half4 main(float2 xy) {
  float2 uv = xy / resolution;

  // The tracking band: a thin stripe crawling up, warping what it crosses.
  float band = fract(uv.y * 0.6 - time * 0.11);
  float inBand = smoothstep(0.982, 1.0, band) * param;

  // Per-line horizontal wobble, much stronger inside the band.
  float wobble = sin(uv.y * 260.0 + time * 40.0) * (1.0 + inBand * 26.0);
  float2 p = xy + float2(wobble * (0.5 + 2.2 * amount) * (resolution.x / 960.0), 0.0);

  // Head-switching noise: the last few lines tear sideways.
  if (uv.y > 0.982) {
    p.x += (hash(float2(floor(xy.y), floor(time * 30.0))) - 0.5) * 0.09 * resolution.x * amount;
  }

  // Y/C separation: chroma bleeds sideways while luma stays put.
  float bleed = (2.0 + 6.0 * amount) * (resolution.x / 960.0);
  half4 c = video.eval(p);
  half r = video.eval(p + float2(bleed, 0.0)).r;
  half b = video.eval(p - float2(bleed, 0.0)).b;
  half3 col = half3(r, c.g, b);

  // Washed out: lifted blacks, tired saturation.
  half luma = dot(col, half3(0.299, 0.587, 0.114));
  col = mix(col, half3(luma, luma, luma), 0.28 * amount);
  col = col * (1.0 - 0.10 * amount) + 0.045 * amount;

  // Scanlines and tape noise; the band flashes bright.
  col *= 1.0 - 0.15 * amount * (0.5 + 0.5 * sin(xy.y * 3.14159));
  col += (hash(xy + fract(time) * 63.0) - 0.5) * (0.05 + 0.05 * amount + 0.2 * inBand);
  col += inBand * 0.22;

  return half4(clamp(col, 0.0, 1.0), 1.0);
}`;

/**
 * Super 8 — home movies: the film never sits still in the gate (weave),
 * the lamp flickers, the stock is warm and faded, grain everywhere, dust
 * lands on random frames, and the lens vignettes hard. Jitter is
 * quantized to 18fps because that's how the projector ran.
 * `param` is the grain level.
 */
const SUPER8 = `${COMMON}
half4 main(float2 xy) {
  float frame = floor(time * 18.0);

  // Gate weave: the whole frame drifts a little, differently every frame.
  float2 weave = float2(hash(float2(frame, 3.0)) - 0.5, hash(float2(frame, 7.0)) - 0.5)
               * resolution.x * 0.007 * amount;
  half3 col = video.eval(xy + weave).rgb;

  // Faded, amber-cast stock.
  half luma = dot(col, half3(0.299, 0.587, 0.114));
  col = mix(col, half3(luma, luma, luma), 0.15 * amount);
  col = mix(col, col * half3(1.10, 0.98, 0.80), amount);

  // Projector-lamp flicker.
  col *= 1.0 - (0.06 + 0.08 * hash(float2(frame, 11.0))) * amount;

  // Film grain, refreshed per projected frame.
  col += (hash(xy * 0.7 + frame) - 0.5) * (0.04 + 0.22 * param);

  // Dust: an occasional bright speck, alive for a single frame.
  float dust = hash(float2(floor(xy.x / 90.0), floor(xy.y / 90.0)) + frame * 0.37);
  if (dust > 0.996) { col += half3(0.5, 0.5, 0.45); }

  // Heavy lens vignette.
  float2 uv = xy / resolution - 0.5;
  col *= 1.0 - dot(uv, uv) * (0.35 + 1.0 * amount);

  return half4(clamp(col, 0.0, 1.0), 1.0);
}`;

/**
 * CRT — a tube television: the picture bows outward (barrel distortion),
 * lands on RGB phosphor stripes, glows a little into its neighbors, and
 * dims between scanlines. Outside the glass: nothing.
 * `param` is the curvature.
 */
const CRT = `${COMMON}
half4 main(float2 xy) {
  // Barrel distortion around the center.
  float2 uv = xy / resolution * 2.0 - 1.0;
  float k = (0.04 + 0.20 * param) * amount;
  uv *= 1.0 + k * dot(uv, uv);
  float2 p = (uv + 1.0) * 0.5 * resolution;

  // Off the tube: black glass.
  if (p.x < 0.0 || p.y < 0.0 || p.x >= resolution.x || p.y >= resolution.y) {
    return half4(0.0, 0.0, 0.0, 1.0);
  }

  half3 col = video.eval(p).rgb;
  // A touch of bloom: phosphors light their vertical neighbors.
  col += (video.eval(p + float2(0.0, 1.5)).rgb + video.eval(p - float2(0.0, 1.5)).rgb) * 0.16;
  col /= 1.32;

  // RGB phosphor stripes.
  float ph = mod(floor(xy.x), 3.0);
  half3 mask = half3(ph == 0.0 ? 1.3 : 0.65, ph == 1.0 ? 1.3 : 0.65, ph == 2.0 ? 1.3 : 0.65);
  col *= mix(half3(1.0, 1.0, 1.0), mask, amount);

  // Scanlines, in distorted space so they follow the tube.
  col *= 1.0 - 0.22 * amount * (0.5 + 0.5 * sin(p.y * 3.14159));

  // The glass edge falls off fast.
  float2 q = abs(uv);
  col *= smoothstep(1.0, 0.94, max(q.x, q.y));

  return half4(clamp(col * 1.12, 0.0, 1.0), 1.0);
}`;

/**
 * Game Boy — 160 fat pixels and four shades of pea green: the luma is
 * quantized to 4 levels through a 2x2 ordered-dither matrix (that's what
 * makes flat areas checker instead of banding), then mapped onto the DMG
 * palette. `param` is the pixel size.
 */
const GAMEBOY = `${COMMON}
half4 main(float2 xy) {
  // Chunky pixels, resolution-relative so exports match the preview.
  float cell = (3.0 + floor(param * 9.0)) * (resolution.x / 400.0);
  float2 p = (floor(xy / cell) + 0.5) * cell;
  half3 src = video.eval(p).rgb;
  float luma = dot(src, half3(0.299, 0.587, 0.114));

  // 2x2 Bayer matrix [[0,2],[3,1]] as a closed form.
  float bx = mod(floor(xy.x / cell), 2.0);
  float by = mod(floor(xy.y / cell), 2.0);
  float threshold = (bx * 2.0 + by * 3.0 - bx * by * 4.0 + 0.5) / 4.0;
  float level = clamp(floor(luma * 4.0 + (threshold - 0.5)), 0.0, 3.0);

  // The four greens of the original DMG screen.
  half3 col = level < 0.5 ? half3(0.059, 0.219, 0.059)
            : level < 1.5 ? half3(0.188, 0.384, 0.188)
            : level < 2.5 ? half3(0.545, 0.675, 0.059)
            :               half3(0.608, 0.737, 0.059);

  return half4(mix(src, col, amount), 1.0);
}`;

export const FILTERS: RetroFilter[] = [
  {
    id: 'original',
    name: 'Original',
    tagline: 'The footage as shot',
    sksl: null,
    param: {label: '—', default: 0.5},
  },
  {
    id: 'vhs',
    name: 'VHS',
    tagline: '1985, taped over twice',
    sksl: VHS,
    param: {label: 'Tape wear', default: 0.45},
    osd: true,
  },
  {
    id: 'super8',
    name: 'Super 8',
    tagline: 'Summer home movies',
    sksl: SUPER8,
    param: {label: 'Grain', default: 0.4},
  },
  {
    id: 'crt',
    name: 'CRT',
    tagline: 'The living-room tube',
    sksl: CRT,
    param: {label: 'Curvature', default: 0.5},
  },
  {
    id: 'gameboy',
    name: 'Game Boy',
    tagline: 'Four shades of green',
    sksl: GAMEBOY,
    param: {label: 'Pixel size', default: 0.35},
  },
];

export const filterById = (id: string): RetroFilter => {
  'worklet';
  return FILTERS.find((filter) => filter.id === id) ?? FILTERS[0]!;
};
