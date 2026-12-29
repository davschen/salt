import * as Network from 'expo-network';
import { AppState } from 'react-native';
import { create } from 'zustand';

import { reachable } from './backend';

/** The phone has no connection at all. A weak one, or a hotel's page to sign in to, doesn't count: that shows by itself. */
export const useOnline = create(() => ({ offline: false }));

let way: string | undefined;
const heard = ({ isConnected, type }: { isConnected?: boolean; type?: string }) => {
  const was = useOnline.getState().offline;
  useOnline.setState({ offline: isConnected === false });
  // Back, or from Wi-Fi to the phone's own: what had stopped may work now.
  if (isConnected && (was || (way && way !== type))) nudge();
  way = type;
};

/** From the app's start on. */
export function watchOnline() {
  Network.getNetworkStateAsync().then(heard, () => {});
  Network.addNetworkStateListener(heard);
}

const stopped = new Set<() => void>();
/** Whatever had stopped goes on, from where it was: for Try again, and when the connection changes. */
export const nudge = () => {
  for (const go of [...stopped]) go();
};
/** How often it looks by itself whether the connection works again. */
const LOOK = 15_000;
/** Once something that stopped can go on. */
export const goesOn = () =>
  new Promise<void>((resolve) => {
    const go = () => {
      clearInterval(look);
      stopped.delete(go);
      resolve();
    };
    const look = setInterval(() => {
      if (useOnline.getState().offline || AppState.currentState === 'background') return;
      void reachable().then((yes) => yes && stopped.has(go) && go());
    }, LOOK);
    stopped.add(go);
  });

/** Once there's a connection; at once if there is. */
export const online = () =>
  new Promise<void>((resolve) => {
    if (!useOnline.getState().offline) return resolve();
    const stop = useOnline.subscribe(({ offline }) => {
      if (offline) return;
      stop();
      resolve();
    });
  });

/** Does it, and once more from the start when the connection was gone, as soon as it's back. */
export async function whenOnline<T>(work: () => Promise<T>, still = () => true): Promise<T> {
  for (;;) {
    await online();
    if (!still()) throw new Error('Stopped');
    try {
      return await work();
    } catch (e) {
      // The phone says so a moment after a request fails.
      if (!useOnline.getState().offline) await new Promise((next) => setTimeout(next, 500));
      if (!useOnline.getState().offline || !still()) throw e;
    }
  }
}
