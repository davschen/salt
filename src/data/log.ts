import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { db, live } from './backend';

/**
 * Notes from the phone for problems that only show on a device (agents read them with SQL from
 * `public.client_logs`). Fire and forget: never throws, never slows the app, does nothing when
 * signed out or on sample data. Keep `area` short ("frames", "upload") and never put personal
 * data in the message.
 */
export function logEvent(
  kind: 'error' | 'info',
  area: string,
  message: string,
  detail?: Record<string, unknown>,
) {
  // Also in the console, so simulator runs (app-log.txt from ios-screens) show it.
  console.log(`[salt:${kind}] [${area}] ${message}`, detail ? JSON.stringify(detail) : '');
  void fetch('http://127.0.0.1:9099/', { method: 'POST', body: `${Date.now()} log ${area} ${message} ${JSON.stringify(detail ?? null)}` }).catch(() => {});
  if (!live) return;
  void (async () => {
    try {
      const { data } = await db().auth.getSession();
      if (!data.session) return;
      await db()
        .from('client_logs')
        .insert({
          kind,
          area: area.slice(0, 60),
          message: message.slice(0, 2000),
          detail: detail ?? null,
          platform: `${Platform.OS} ${Platform.Version}`.slice(0, 40),
          // The commit it was published from (eas-update.yml), to tell a bug from an app not reopened.
          app_version:
            `${Constants.expoConfig?.version ?? ''} ${process.env.EXPO_PUBLIC_BUILD ?? ''}`.trim(),
        });
    } catch {
      // Logging must never break the app.
    }
  })();
}

/** The message of anything thrown. */
export const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));
