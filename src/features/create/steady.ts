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

/**
 * Asks once more when the first try fails, or beside it when it's still silent after `ms`: a lost connection can
 * take an iPhone 40 seconds to notice. The first answer counts.
 */
export const orAgain = <T>(work: () => Promise<T>, ms: number) =>
  new Promise<T>((resolve, reject) => {
    let [tries, failed] = [0, 0];
    const ask = () => {
      tries++;
      work().then(done(resolve), (e: unknown) => {
        failed++;
        if (tries < 2) {
          clearTimeout(late);
          ask();
        } else if (failed === tries) reject(e as Error);
      });
    };
    const done = (then: (answer: T) => void) => (answer: T) => {
      clearTimeout(late);
      then(answer);
    };
    const late = setTimeout(ask, ms);
    ask();
  });
