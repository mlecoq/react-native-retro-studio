import { exportVideoComposition, getValidEncoderConfigurations } from '@azzapp/react-native-skia-video';
import { Paths } from 'expo-file-system';
import { Asset as MediaAsset, requestPermissionsAsync } from 'expo-media-library';
import { useCallback, useState } from 'react';
import { Platform } from 'react-native';
import { buildComposition } from './composition';
import { drawFrame } from './drawFrame';
import type { Project, Settings } from './types';

const FRAME_RATE = 30;
const BIT_RATE = 8_000_000;
/** Exports keep the source's own aspect ratio, capped at 1080p-class sizes. */
const MAX_EXPORT_SIZE = 1920;

export type ExportPhase = 'idle' | 'rendering' | 'saving' | 'done' | 'error';

/**
 * Renders the filtered video to an MP4 at the source's aspect ratio (audio
 * kept) and saves it to the photo library — the exact same drawFrame as the
 * preview, replayed frame-perfect on a background thread.
 */
export const useExport = (project: Project | null, settings: Settings) => {
  const [phase, setPhase] = useState<ExportPhase>('idle');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const start = useCallback(async () => {
    if (!project) return;
    try {
      const permission = await requestPermissionsAsync(true);
      if (!permission.granted) {
        throw new Error('Permission to save to the photo library was denied.');
      }
      setPhase('rendering');
      setProgress(0);

      const { video } = project;
      const scale = Math.min(1, MAX_EXPORT_SIZE / Math.max(video.width, video.height));
      // Hardware encoders want even dimensions.
      const width = Math.round((video.width * scale) / 2) * 2;
      const height = Math.round((video.height * scale) / 2) * 2;

      const encoderConfig =
        Platform.OS === 'android'
          ? getValidEncoderConfigurations(width, height, FRAME_RATE, BIT_RATE)?.[0]
          : null;

      // Plain-data snapshot captured by the export worklet.
      const snapshotSettings = settings;

      const outPath = `${Paths.cache.uri}retro-${Date.now()}.mp4`.replace('file://', '');
      await exportVideoComposition({
        videoComposition: buildComposition(video),
        outPath,
        width: encoderConfig?.width ?? width,
        height: encoderConfig?.height ?? height,
        frameRate: encoderConfig?.frameRate ?? FRAME_RATE,
        bitRate: encoderConfig?.bitRate ?? BIT_RATE,
        encoderName: encoderConfig?.encoderName,
        drawFrame: ({ canvas, width: w, height: h, currentTime, frames }) => {
          'worklet';
          drawFrame({
            canvas,
            width: w,
            height: h,
            currentTime,
            frames,
            settings: snapshotSettings,
          });
        },
        // One scheduled state update per frame can starve the JS thread and
        // freeze the progress bar; only commit whole-percent changes —
        // returning the previous value lets React bail out of the render.
        onProgress: ({ framesCompleted, nbFrames }) =>
          setProgress((previous) => {
            const next = framesCompleted / nbFrames;
            return Math.round(next * 100) > Math.round(previous * 100) ? next : previous;
          }),
      });

      setPhase('saving');
      await MediaAsset.create(`file://${outPath}`);
      setPhase('done');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Export failed');
      setPhase('error');
    }
  }, [project, settings]);

  const reset = useCallback(() => {
    setPhase('idle');
    setProgress(0);
    setError(null);
  }, []);

  return { phase, progress, error, start, reset };
};
