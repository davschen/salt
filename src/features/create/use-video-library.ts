import {
  addListener,
  Asset,
  AssetField,
  MediaType,
  presentPermissionsPicker,
  Query,
  usePermissions,
} from 'expo-media-library';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as FileSystem from 'expo-file-system/legacy';
import { useEffect } from 'react';
import { Linking, Platform } from 'react-native';

/** Newest videos shown in the gallery. */
const LIMIT = 200;

export type LibraryVideo = { id: string; duration: number; thumb: string };

/**
 * Access the person gave salt to their library:
 * - asking: the system prompt hasn't been answered yet
 * - all: every video
 * - limited: only the videos they picked (iOS "Limit Access", Android "Select photos")
 * - denied: none
 */
export type LibraryAccess = 'asking' | 'all' | 'limited' | 'denied';

/**
 * The phone's videos, newest first, after asking for access once. With limited access only the
 * picked videos come back, and `manage()` reopens the system picker to change the selection.
 */
export function useVideoLibrary(enabled: boolean) {
  const [permission, request] = usePermissions({ granularPermissions: ['video'] });
  const granted = Boolean(permission?.granted);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (enabled && permission?.status === 'undetermined' && permission.canAskAgain) void request();
  }, [enabled, permission?.status, permission?.canAskAgain, request]);

  const { data: videos = [], refetch } = useQuery({
    queryKey: ['video-library', permission?.accessPrivileges],
    queryFn: loadVideos,
    enabled: enabled && granted,
  });

  // Fires when videos are added or removed, and when the person changes what salt may see.
  useEffect(() => {
    if (!enabled || !granted) return;
    const sub = addListener(
      () => void queryClient.invalidateQueries({ queryKey: ['video-library'] }),
    );
    return () => sub.remove();
  }, [enabled, granted, queryClient]);

  const access: LibraryAccess = !permission
    ? 'asking'
    : granted
      ? permission.accessPrivileges === 'limited'
        ? 'limited'
        : 'all'
      : permission.status === 'undetermined'
        ? 'asking'
        : 'denied';

  return {
    access,
    videos,
    /** Change which videos salt can see (limited access). */
    manage: async () => {
      await presentPermissionsPicker(['video']);
      await refetch();
    },
    openSettings: () => void Linking.openSettings(),
  };
}

/**
 * A file salt can upload for a library video: iOS gives the file's place inside the Photos
 * library (downloading it from iCloud first if needed), which the player can read but the
 * uploader, which runs outside the app, can't. So it's copied into the app's cache first.
 */
export async function videoFile(id: string) {
  const source = await new Asset(id).getUri();
  const extension = source.split('?')[0].split('.').pop()?.toLowerCase() || 'mov';
  const copy = `${FileSystem.cacheDirectory}upload-${Date.now()}.${extension}`;
  await FileSystem.copyAsync({ from: source, to: copy });
  return copy;
}

export async function loadVideos(): Promise<LibraryVideo[]> {
  const found = await new Query()
    .eq(AssetField.MEDIA_TYPE, MediaType.VIDEO)
    .orderBy({ key: AssetField.CREATION_TIME, ascending: false })
    .limit(LIMIT)
    .exeForMetadata();
  return Promise.all(
    found.map(async (m) => ({
      id: m.id,
      // The library reports milliseconds; the app works in seconds.
      duration: (m.duration ?? 0) / 1000,
      // iOS ids are already Photos addresses ("ph://..."), which images load directly; Android
      // needs the file's content address.
      thumb:
        Platform.OS === 'ios'
          ? m.id.startsWith('ph://')
            ? m.id
            : `ph://${m.id}`
          : await new Asset(m.id).getUri(),
    })),
  );
}
