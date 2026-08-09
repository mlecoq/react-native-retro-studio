import { useVideoCompositionPlayer } from '@azzapp/react-native-skia-video';
import { Canvas, Image as SkiaImage } from '@shopify/react-native-skia';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { buildComposition } from '../editor/composition';
import { drawFrame } from '../editor/drawFrame';
import type { Project, Settings } from '../editor/types';
import { Icon } from './ui/icon';

type Size = { width: number; height: number };

/**
 * Live preview: the same drawFrame as the export. Sliders write into
 * `knobsOverride` (a shared value the worklet reads next frame) so the
 * filter reacts under the finger without a React render.
 */
export const VideoPreview = ({
  project,
  settings,
  knobsOverride,
  size,
}: {
  project: Project;
  settings: Settings;
  knobsOverride: SharedValue<{ amount: number; param: number } | null>;
  size: Size;
}) => {
  const composition = useMemo(() => buildComposition(project.video), [project.video]);
  const playbackTime = useSharedValue(0);

  const { currentFrame, player } = useVideoCompositionPlayer({
    composition,
    drawFrame: ({ canvas, width, height, currentTime, frames }) => {
      'worklet';
      drawFrame({
        canvas,
        width,
        height,
        currentTime,
        frames,
        settings,
        knobsOverride,
        playbackTimeOut: playbackTime,
      });
    },
    width: size.width,
    height: size.height,
    autoPlay: true,
    isLooping: true,
  });

  const [isPlaying, setIsPlaying] = useState(true);
  const togglePlayback = () => {
    if (!player) return;
    if (isPlaying) player.pause();
    else player.play();
    setIsPlaying(!isPlaying);
  };

  // ----- progress bar ------------------------------------------------------

  const [barWidth, setBarWidth] = useState(0);
  const progressStyle = useAnimatedStyle(() => ({
    width:
      project.video.duration > 0
        ? (playbackTime.value / project.video.duration) * barWidth
        : 0,
  }));
  const seekTo = (fraction: number) => {
    player?.seekTo(Math.max(0, Math.min(fraction, 0.999)) * project.video.duration);
  };
  const seek = Gesture.Pan()
    .minDistance(0)
    .onChange((e) => {
      'worklet';
      if (barWidth > 0) runOnJS(seekTo)(e.x / barWidth);
    });

  return (
    <View>
      <Pressable onPress={togglePlayback}>
        <View className="overflow-hidden rounded-3xl border border-border bg-surface" style={size}>
          <Canvas style={size}>
            <SkiaImage
              image={currentFrame}
              x={0}
              y={0}
              width={size.width}
              height={size.height}
              fit="fill"
            />
          </Canvas>
          {!isPlaying && (
            <View className="absolute inset-0 items-center justify-center">
              <View className="h-16 w-16 items-center justify-center rounded-full bg-background/70">
                <Icon name="play-fill" size={28} />
              </View>
            </View>
          )}
        </View>
      </Pressable>

      <View className="mt-3 px-1">
        <GestureDetector gesture={seek}>
          <View
            className="h-8 justify-center"
            onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
          >
            <View className="h-1.5 overflow-hidden rounded-full bg-surface-2">
              <Animated.View className="h-full rounded-full bg-accent" style={progressStyle} />
            </View>
          </View>
        </GestureDetector>
      </View>
    </View>
  );
};
