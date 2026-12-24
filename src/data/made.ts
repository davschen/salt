import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { create } from 'zustand';

import { queryClient } from './cache';
import { errorText, logEvent } from './log';
import { useMe } from './me';
import { source } from './source';
import type { Made } from './types';

/** Your photos on their way up, newest first. They show from the phone meanwhile (`useMade`). */
export const usePendingPhotos = create<{ photos: { recipeId: string; made: Made }[] }>()(() => ({
  photos: [],
}));

/** The long side of a photo as it's kept. */
const LONG = 1600;
/** Smaller, and saved anew: that also leaves out where it was taken. */
async function plain(uri: string) {
  const full = await ImageManipulator.manipulate(uri).renderAsync();
  const size = full.width >= full.height ? { width: LONG } : { height: LONG };
  const small =
    Math.max(full.width, full.height) > LONG
      ? await ImageManipulator.manipulate(full).resize(size).renderAsync()
      : full;
  return (await small.saveAsync({ compress: 0.8, format: SaveFormat.JPEG })).uri;
}

/**
 * You cooked it, with a photo or not. The photo shows at once and goes up behind it. `onFailed`
 * gets a way to try again, which carries on where it stopped.
 */
export function postPhoto(
  recipeId: string,
  photo: string | undefined,
  onFailed: (again: () => void) => void,
) {
  const { id: me, name, signedIn } = useMe.getState();
  // Nobody to keep it for.
  if (!signedIn) return;
  const key = `sending-${Date.now()}`;
  let cookId: string | undefined;
  let file: string | undefined;
  const drop = () =>
    usePendingPhotos.setState((s) => ({
      photos: s.photos.filter((p) => ![key, cookId].includes(p.made.id)),
    }));
  const show = () => {
    if (!photo) return;
    const at = new Date().toISOString();
    const made = { id: cookId ?? key, uri: photo, at, who: { id: me, name } };
    drop();
    usePendingPhotos.setState((s) => ({
      photos: [{ recipeId, made: { ...made, mine: true, sending: true } }, ...s.photos],
    }));
  };
  const run = async () => {
    show();
    try {
      cookId ??= await source.markCooked({ recipeId, name });
      if (photo) {
        file ??= await plain(photo);
        await source.sendPhoto(cookId, file);
        show();
        // The one from the server is loaded before it takes over, so nothing blinks.
        const { made } = await source.getMade(recipeId);
        const uri = made.find((m) => m.id === cookId)?.uri;
        if (uri) await Image.prefetch(uri).catch(() => false);
      }
      await queryClient.invalidateQueries();
      drop();
    } catch (e) {
      logEvent('error', 'photo', errorText(e), { cooked: Boolean(cookId), photo: Boolean(photo) });
      drop();
      onFailed(() => void run());
    }
  };
  void run();
}
