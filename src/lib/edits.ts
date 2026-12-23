import { errorText, keepEdits, logEvent, useMe } from '@/data';

import { useDrafts, type SavedDraft } from './drafts';

/**
 * salt's owner corrects what Salt makes of their videos: both versions go to the server, where
 * they can be compared (`docs/tasks/backend.md`, "Learn from the owner's edits"). Words and
 * amounts only, never pictures or video, and nobody else's: the database refuses those too.
 */
type Made = Pick<SavedDraft, 'title' | 'description' | 'intro' | 'steps'> &
  Pick<SavedDraft, 'leftover' | 'first' | 'did' | 'heard' | 'looked' | 'raw' | 'duration'>;

const both = ({ title, description, intro, steps, leftover = [], ...d }: Made) => ({
  // Null: a draft from before this was kept.
  first: d.first ?? null,
  now: { title, description, intro, steps, leftover },
  ...{ did: d.did ?? [], heard: d.heard ?? [], looked: d.looked ?? [] },
  ...{ raw: d.raw ?? '', duration: d.duration },
});

const failed = (e: unknown) => logEvent('error', 'edits', errorText(e));

let sending = false;
/** Sends every draft of the owner's that has changed since. Never throws. */
export async function sendDrafts() {
  const { owner, id: me } = useMe.getState();
  if (!owner || sending) return;
  sending = true;
  try {
    for (const d of useDrafts.getState().drafts) {
      if (d.owner !== me || d.toSplit || d.sent === d.savedAt) continue;
      await keepEdits(d.id, both(d));
      const sent = d.savedAt;
      useDrafts.setState((s) => ({
        drafts: s.drafts.map((x) => (x.id === d.id ? { ...x, sent } : x)),
      }));
    }
  } catch (e) {
    failed(e);
  } finally {
    sending = false;
  }
}

/** A recipe as it's published; call the answer with its id once it's up. */
export function published(made: Made, draftId?: string): (recipeId: string) => void {
  const what = both(made);
  return (id) => {
    if (useMe.getState().owner) void keepEdits(draftId ?? `post-${id}`, what, id).catch(failed);
  };
}

/** A posted recipe, changed and saved: Salt's first version stays as it was. */
export function savedAgain(id: string, now: object) {
  if (useMe.getState().owner) void keepEdits(`post-${id}`, { now }, id).catch(failed);
}

// Those already on the phone, once we know whose it is.
useMe.subscribe((m, was) => {
  if (m.owner && !was.owner) void sendDrafts();
});
useDrafts.persist.onFinishHydration(() => void sendDrafts());
