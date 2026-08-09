import { FilterMode, MipmapMode, Skia, TileMode } from '@shopify/react-native-skia';
import type { SkCanvas, SkShader } from '@shopify/react-native-skia';
import type { VideoFrame } from '@azzapp/react-native-skia-video';
import type { SharedValue } from 'react-native-reanimated';
import { filterById } from '../filters/filters';
import { drawCamcorderOsd } from './osd';
import { getEffect } from './skiaCache';
import type { Settings } from './types';

/**
 * Draws one frame: the video cover-fitted into the canvas, seen through the
 * era's shader. One worklet for the live preview AND the export.
 *
 * The frame reaches the effect as a CHILD SHADER (makeShaderWithChildren),
 * so the SkSL samples it per output pixel — that's what lets VHS displace
 * lines and CRT bend the whole picture without any intermediate surface.
 *
 * NOTE: worklet closures are captured where a function is DEFINED, so every
 * helper must appear before the function that calls it.
 */

/** The frame as a cover-fitted shader, honoring its rotation flag. */
const coverShader = (
  frame: VideoFrame,
  width: number,
  height: number
): { shader: SkShader; dispose: () => void } => {
  'worklet';
  const image = Skia.Image.MakeImageFromNativeTextureUnstable(
    frame.texture,
    frame.width,
    frame.height
  );
  const rotated = frame.rotation % 180 !== 0;
  const visibleWidth = rotated ? image.height() : image.width();
  const visibleHeight = rotated ? image.width() : image.height();
  const scale = Math.max(width / visibleWidth, height / visibleHeight);

  const matrix = Skia.Matrix();
  matrix.translate(width / 2, height / 2);
  matrix.scale(scale, scale);
  matrix.rotate((frame.rotation * Math.PI) / 180);
  matrix.translate(-image.width() / 2, -image.height() / 2);

  const shader = image.makeShaderOptions(
    TileMode.Clamp,
    TileMode.Clamp,
    FilterMode.Linear,
    MipmapMode.None,
    matrix
  );
  return {
    shader,
    dispose: () => {
      'worklet';
      shader.dispose();
      image.dispose();
    },
  };
};

export type DrawFrameOptions = {
  canvas: SkCanvas;
  width: number;
  height: number;
  currentTime: number;
  frames: Record<string, VideoFrame>;
  settings: Settings;
  /** Preview only: live knob values while a slider is mid-drag. */
  knobsOverride?: SharedValue<{ amount: number; param: number } | null> | null;
  /** Preview only: drives the progress bar without re-rendering React. */
  playbackTimeOut?: SharedValue<number> | null;
};

export const drawFrame = (options: DrawFrameOptions) => {
  'worklet';
  const { canvas, width, height, currentTime, settings } = options;
  canvas.drawColor(Skia.Color('#000000'));

  const frame = options.frames['video'];
  if (!frame) return;

  const override = options.knobsOverride?.value;
  const amount = override?.amount ?? settings.amount;
  const param = override?.param ?? settings.param;
  const filter = filterById(settings.filterId);

  const video = coverShader(frame, width, height);
  const paint = Skia.Paint();

  if (filter.sksl === null) {
    paint.setShader(video.shader);
    canvas.drawPaint(paint);
    paint.dispose();
    video.dispose();
  } else {
    const effect = getEffect(filter.id, filter.sksl);
    // Uniform order follows the declarations in filters.ts:
    // resolution (float2), time, amount, param.
    const shader = effect.makeShaderWithChildren(
      [width, height, currentTime, amount, param],
      [video.shader]
    );
    paint.setShader(shader);
    canvas.drawPaint(paint);
    paint.dispose();
    shader.dispose();
    video.dispose();
  }

  if (filter.osd) drawCamcorderOsd(canvas, width, height, currentTime);

  if (options.playbackTimeOut) options.playbackTimeOut.value = currentTime;
};
