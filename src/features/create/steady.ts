import { AppState } from 'react-native';

/**
 * Does something that leaving the app can break (iPhones pause it): if it fails and you had left,
 * it starts again once you're back. Copying your recipe from another app is part of the flow.
 */
export async function steady<T>(work: () => Promise<T>): Promise<T> {
  let left = AppState.currentState === 'background';
  const watch = AppState.addEventListener('change', (state) => {
    if (state === 'background') left = true;
  });
  try {
    return await work();
  } catch (e) {
    if (!left) throw e;
  } finally {
    watch.remove();
  }
  await here();
  return steady(work);
}

/** Once the app is on screen. */
const here = () =>
  new Promise<void>((resolve) => {
    if (AppState.currentState !== 'background') return resolve();
    const back = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      back.remove();
      resolve();
    });
  });
