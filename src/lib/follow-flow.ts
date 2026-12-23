import { create } from 'zustand';

import { useMe } from '@/data';

/**
 * Following: the tap follows at once (free), then a drawer offers a subscription. Closing the
 * drawer keeps the follow. The drawer shows once per creator per session, and only for creators
 * with something paid (the drawer checks). This is the shared state; the drawer lives in the
 * Creator feature (FollowFlow), mounted once at the root.
 */
type Flow = {
  /** The creator the drawer is about; null when it's closed. */
  creatorId: string | null;
  /** Creators the drawer has already been shown for this session. */
  offered: string[];
  followed: (creatorId: string) => void;
  close: () => void;
};

export const useFollowFlow = create<Flow>()((set, get) => ({
  creatorId: null,
  offered: [],
  followed: (creatorId) => {
    if (get().offered.includes(creatorId)) return;
    set({ creatorId, offered: [...get().offered, creatorId] });
  },
  close: () => set({ creatorId: null }),
}));

/** The Follow button's action: follows (and offers a subscription), or unfollows. */
export function useFollow() {
  const toggle = useMe((m) => m.toggle);
  const followed = useFollowFlow((f) => f.followed);
  return (creatorId: string) => {
    const was = useMe.getState().following.includes(creatorId);
    toggle('following', creatorId);
    if (!was) followed(creatorId);
  };
}
