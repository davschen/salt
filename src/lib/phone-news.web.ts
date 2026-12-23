import { create } from 'zustand';

/** The web preview has no phone to ask: it says yes to the question and nothing is sent. */
export type Says = 'ask' | 'yes' | 'no';
export const usePhoneNews = create<{ says: Says | null; offered: boolean }>(() => ({
  says: 'ask',
  offered: false,
}));
export const lookAtPhone = async () => usePhoneNews.getState().says;
export const offeredNews = () => usePhoneNews.setState({ offered: true });
export async function askPhone() {
  usePhoneNews.setState({ says: 'yes', offered: true });
  return true;
}
