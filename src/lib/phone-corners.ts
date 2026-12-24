import { Platform } from 'react-native';

/**
 * How round the phone's own screen is, in points. iOS doesn't tell an app without native code of our
 * own, so it's by the size of the screen. From memory: too small shows a sliver of the page behind.
 */
const CORNERS: Record<string, number> = {
  ...{ '375x667': 0, '414x736': 0 },
  ...{ '375x812': 40, '414x896': 41, '390x844': 47, '428x926': 53 },
  ...{ '393x852': 55, '430x932': 55 },
  ...{ '402x874': 62, '420x912': 62, '440x956': 62 },
};

export const phoneCorner = ({ width, height }: { width: number; height: number }) =>
  Platform.OS === 'ios' ? (CORNERS[`${width}x${height}`] ?? (height / width > 2 ? 55 : 0)) : 28;
