/**
 * Retro Studio gives any video the look of another decade: one SkSL shader
 * per era (see filters/filters.ts), two live knobs, export at the source's
 * own size. No analysis pass, no models — the shader IS the app.
 */

/** The source video, straight from the picker or the bundled sample. */
export type SourceVideo = {
  uri: string;
  width: number;
  height: number;
  duration: number;
};

export type Settings = {
  /** Which era (filters/filters.ts id). */
  filterId: string;
  /** Master intensity, 0..1. */
  amount: number;
  /** The era-specific knob, 0..1 (tape wear, grain, curvature, pixels…). */
  param: number;
};

export const DEFAULT_SETTINGS: Settings = {
  filterId: 'vhs',
  amount: 0.7,
  param: 0.45,
};

export type Project = {
  video: SourceVideo;
};
