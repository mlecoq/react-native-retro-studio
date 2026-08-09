import type { VideoComposition } from '@azzapp/react-native-skia-video';
import type { SourceVideo } from './types';

/** Decoders don't need to work above the export size. */
const MAX_DECODE_SIZE = 1920;

/** The simplest composition of the series: the whole video, audio kept. */
export const buildComposition = (video: SourceVideo): VideoComposition => {
  const scale = Math.min(1, MAX_DECODE_SIZE / Math.max(video.width, video.height));
  return {
    duration: video.duration,
    items: [
      {
        kind: 'video',
        id: 'video',
        path: video.uri.replace('file://', ''),
        compositionStartTime: 0,
        startTime: 0,
        duration: video.duration,
        resolution: {
          width: Math.round(video.width * scale),
          height: Math.round(video.height * scale),
        },
        audio: true,
      },
    ],
  };
};
