import * as Network from 'expo-network';
import { create } from 'zustand';

/** The phone has no connection at all. A weak one, or a hotel's page to sign in to, doesn't count: that shows by itself. */
export const useOnline = create(() => ({ offline: false }));

const heard = ({ isConnected }: { isConnected?: boolean }) =>
  useOnline.setState({ offline: isConnected === false });

/** From the app's start on. */
export function watchOnline() {
  Network.getNetworkStateAsync().then(heard, () => {});
  Network.addNetworkStateListener(heard);
}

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
