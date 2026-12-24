import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/**
 * What an action feels like (design system section 8, haptics). Pick by what the tap means:
 * - `select`: choosing among options or moving between them (tabs, save, checkbox, chapter, step).
 * - `tap`: an ordinary button (secondary and icon buttons, opening a sheet, play and pause).
 * - `commit`: the main action on a screen (primary buttons: Finish step 5, Publish, Subscribe).
 * - `warning`: destructive, or not possible yet (danger buttons, disabled taps, deleting).
 * - `success`: something finished (cook mode's Done, published).
 * - `error`: something failed.
 * - `like`: one firm tap, then a quick soft flurry with the hearts.
 */
export type HapticKind = 'select' | 'tap' | 'commit' | 'warning' | 'success' | 'error' | 'like';

const { ImpactFeedbackStyle: Impact, NotificationFeedbackType: Note } = Haptics;

/** The flurry after a like: soft taps as the hearts fly, quick then spreading out. */
const FLURRY = [90, 125, 160, 195, 230, 270, 315, 365, 420, 480];

export function haptic(kind: HapticKind) {
  // No haptics on the web; a phone without them just does nothing.
  if (Platform.OS === 'web') return;
  const quiet = (p: Promise<unknown>) => void p.catch(() => {});
  switch (kind) {
    case 'select':
      return quiet(Haptics.selectionAsync());
    case 'tap':
      return quiet(Haptics.impactAsync(Impact.Light));
    case 'commit':
      return quiet(Haptics.impactAsync(Impact.Medium));
    case 'warning':
      return quiet(Haptics.notificationAsync(Note.Warning));
    case 'success':
      return quiet(Haptics.notificationAsync(Note.Success));
    case 'error':
      return quiet(Haptics.notificationAsync(Note.Error));
    case 'like':
      quiet(Haptics.impactAsync(Impact.Medium));
      for (const at of FLURRY) setTimeout(() => quiet(Haptics.impactAsync(Impact.Soft)), at);
  }
}
