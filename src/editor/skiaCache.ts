import { Skia } from '@shopify/react-native-skia';
import type { SkRuntimeEffect } from '@shopify/react-native-skia';

/**
 * Compiled SkSL lives per worklet runtime: the preview (UI runtime) and the
 * export (its own runtime) each compile once and reuse. Only the SkSL
 * SOURCE STRING crosses runtimes — compiled effects can't.
 */
type Cache = { effects: Record<string, SkRuntimeEffect> };

const getCache = (): Cache => {
  'worklet';
  const holder = globalThis as unknown as { __retroSkiaCache?: Cache };
  holder.__retroSkiaCache ??= { effects: {} };
  return holder.__retroSkiaCache;
};

export const getEffect = (key: string, sksl: string): SkRuntimeEffect => {
  'worklet';
  const cache = getCache();
  if (!cache.effects[key]) {
    const effect = Skia.RuntimeEffect.Make(sksl);
    if (!effect) throw new Error(`SkSL failed to compile: ${key}`);
    cache.effects[key] = effect;
  }
  return cache.effects[key]!;
};
