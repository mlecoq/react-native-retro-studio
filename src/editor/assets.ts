import { Asset } from 'expo-asset';
import type { SourceVideo } from './types';

/**
 * Bundled content: "AEGEAN", a ~28s fictional epic-movie trailer generated
 * for this repo (letterboxed shots, title cards, a synthesized score) — the
 * kind of footage that looks glorious through a worn tape. Fictional on
 * purpose: a real studio trailer couldn't ship in an open-source repo.
 */

/* eslint-disable @typescript-eslint/no-require-imports */
const SAMPLE_VIDEO = require('../../assets/samples/trailer.mp4');
export const SAMPLE_THUMB = require('../../assets/samples/trailer.thumb.jpg');
/* eslint-enable @typescript-eslint/no-require-imports */

export const loadSample = async (): Promise<SourceVideo> => {
  const asset = Asset.fromModule(SAMPLE_VIDEO);
  await asset.downloadAsync();
  return {
    uri: asset.localUri!,
    width: 960,
    height: 540,
    duration: 28.5,
  };
};
