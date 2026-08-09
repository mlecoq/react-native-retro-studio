import { Skia } from '@shopify/react-native-skia';
import type { SkCanvas } from '@shopify/react-native-skia';

/**
 * The camcorder on-screen display for the VHS era: "PLAY ▶" and a tape
 * counter, drawn as SEVEN-SEGMENT characters built from plain rects — the
 * blocky look is period-correct and it costs zero bundled fonts.
 *
 * Everything is sized from the canvas so preview and export match.
 */

// Segment order: A top, B top-right, C bottom-right, D bottom,
// E bottom-left, F top-left, G middle.
const GLYPHS: Record<string, number[]> = {
  '0': [1, 1, 1, 1, 1, 1, 0],
  '1': [0, 1, 1, 0, 0, 0, 0],
  '2': [1, 1, 0, 1, 1, 0, 1],
  '3': [1, 1, 1, 1, 0, 0, 1],
  '4': [0, 1, 1, 0, 0, 1, 1],
  '5': [1, 0, 1, 1, 0, 1, 1],
  '6': [1, 0, 1, 1, 1, 1, 1],
  '7': [1, 1, 1, 0, 0, 0, 0],
  '8': [1, 1, 1, 1, 1, 1, 1],
  '9': [1, 1, 1, 1, 0, 1, 1],
  P: [1, 1, 0, 0, 1, 1, 1],
  L: [0, 0, 0, 1, 1, 1, 0],
  A: [1, 1, 1, 0, 1, 1, 1],
  Y: [0, 1, 1, 1, 0, 1, 1],
};

/** One seven-segment character at (x, y), `h` tall. Returns its advance. */
const drawGlyph = (
  canvas: SkCanvas,
  glyph: string,
  x: number,
  y: number,
  h: number,
  paint: ReturnType<typeof Skia.Paint>
): number => {
  'worklet';
  const w = h * 0.56;
  const t = Math.max(1.5, h * 0.13); // segment thickness

  if (glyph === ':') {
    canvas.drawRect(Skia.XYWHRect(x, y + h * 0.26, t, t), paint);
    canvas.drawRect(Skia.XYWHRect(x, y + h * 0.64, t, t), paint);
    return t + h * 0.3;
  }
  const segments = GLYPHS[glyph];
  if (!segments) return w * 0.6; // space

  const half = h / 2;
  if (segments[0]) canvas.drawRect(Skia.XYWHRect(x + t * 0.6, y, w - t * 1.2, t), paint);
  if (segments[1]) canvas.drawRect(Skia.XYWHRect(x + w - t, y + t * 0.6, t, half - t), paint);
  if (segments[2]) canvas.drawRect(Skia.XYWHRect(x + w - t, y + half + t * 0.4, t, half - t), paint);
  if (segments[3]) canvas.drawRect(Skia.XYWHRect(x + t * 0.6, y + h - t, w - t * 1.2, t), paint);
  if (segments[4]) canvas.drawRect(Skia.XYWHRect(x, y + half + t * 0.4, t, half - t), paint);
  if (segments[5]) canvas.drawRect(Skia.XYWHRect(x, y + t * 0.6, t, half - t), paint);
  if (segments[6]) canvas.drawRect(Skia.XYWHRect(x + t * 0.6, y + half - t / 2, w - t * 1.2, t), paint);
  return w + h * 0.24;
};

const drawText = (
  canvas: SkCanvas,
  text: string,
  x: number,
  y: number,
  h: number,
  paint: ReturnType<typeof Skia.Paint>
) => {
  'worklet';
  let cursor = x;
  for (let i = 0; i < text.length; i++) {
    cursor += drawGlyph(canvas, text[i]!, cursor, y, h, paint);
  }
  return cursor;
};

/** "PLAY ▶" top-left, tape counter bottom-left — the whole camcorder OSD. */
export const drawCamcorderOsd = (
  canvas: SkCanvas,
  width: number,
  height: number,
  currentTime: number
) => {
  'worklet';
  const h = Math.max(12, height * 0.035);
  const margin = width * 0.06;

  // A soft shadow pass then the phosphor-white pass, slightly offset.
  const shadow = Skia.Paint();
  shadow.setColor(Skia.Color('rgba(0,0,0,0.55)'));
  const ink = Skia.Paint();
  ink.setColor(Skia.Color('rgba(238,244,238,0.92)'));

  const minutes = Math.floor(currentTime / 60);
  const seconds = Math.floor(currentTime % 60);
  const framesDigit = Math.floor((currentTime % 1) * 30);
  const counter = `${minutes}:${seconds < 10 ? '0' : ''}${seconds}:${framesDigit < 10 ? '0' : ''}${framesDigit}`;

  for (const [paint, off] of [
    [shadow, Math.max(1, h * 0.08)],
    [ink, 0],
  ] as const) {
    // PLAY ▶
    const after = drawText(canvas, 'PLAY', margin + off, margin + off, h, paint);
    const triangle = Skia.Path.Make();
    triangle.moveTo(after + h * 0.2 + off, margin + h * 0.15 + off);
    triangle.lineTo(after + h * 0.2 + off, margin + h * 0.85 + off);
    triangle.lineTo(after + h * 0.85 + off, margin + h * 0.5 + off);
    triangle.close();
    canvas.drawPath(triangle, paint);
    // tape counter
    drawText(canvas, counter, margin + off, height - margin - h + off, h, paint);
  }
};
