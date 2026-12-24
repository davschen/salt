import { act } from '@testing-library/react-native';
import { Alert } from 'react-native';

/** Listens in on iPhone's alert; `say` presses one of its buttons. */
export function hearAlert() {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  return {
    alert,
    say: (label: string) =>
      act(async () => {
        const choice = alert.mock.lastCall?.[2]?.find((b) => b.text === label);
        if (!choice) throw new Error(`The alert has no "${label}"`);
        choice.onPress?.();
      }),
  };
}
