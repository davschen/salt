# New recipe: Salt splits the video for you

Owner's brief, 2026-12-22. Tasks 1 to 7 are done (see the session log in `docs/handoff.md`); this is
what's left. Work on `feature/backend` and follow "Definition of done" in `AGENTS.md`. Delete this file
when it's done.

## 8. Hear the video before it uploads

Owner's request, 2026-12-22. Today the voiceover check waits for the whole upload and then for Mux's
captions. The sound alone is tiny, so send it first and check the split within seconds.

- **Get the sound off the phone without the video.** Phone videos usually carry AAC sound already, so
  copy it out as it is, with no re-encoding. Try it in plain JavaScript first: read the file in pieces
  with `expo-file-system` (never the whole video in memory), find the audio track, and write an
  `.aac` or `.m4a` file. That should run in Expo Go. **Test it on a real iPhone and Android phone
  before building the rest.** If it can't be done without a native module, stop and tell the owner.
- **New Edge Function `hear`,** signed-in only: takes the audio (cap the size and length), sends it to
  AssemblyAI's pre-recorded API and returns the words with their times. Check that a transcript
  belongs to the caller before returning it. Delete it at AssemblyAI once read. Never log it.
- Model `assemblyai-stt-3-7`, with automatic language detection. Keep the provider, model and key in
  one file, like `_shared/ai.ts`, so it can be swapped. The key is the function secret
  `ASSEMBLYAI_API_KEY`, set by the owner.
- Feed the words into the existing voiceover check (`listen` in `_shared/split-video.ts`), in place of
  Mux's caption lines. Everything the creator has touched stays theirs, as now.
- Report the time from picking a video to the checked split, before and after, on a real phone, and
  score it with `scripts/split/score_app.py` against the current numbers.
- **Later, once Salt has its own build:** the phone's own speech recognition can go first on iPhone,
  with AssemblyAI as the backup and for Android. Don't build this yet.

**The owner's decisions (2026-12-22, later):**
- Pictures and sound run at the same time, from when the video is picked. Salt compares both and shows
  one finished set of steps. **After that nothing changes by itself.** If the transcript is late (about
  10 seconds after the pictures are done), use the pictures alone and leave it there.
- So there is no fallback to Mux captions: remove that step (`listen` in `split-video/index.ts`, `hear`
  in `split-for-me.ts`, the caption clean-up in `attach`).
- Prefer AssemblyAI's sync API (one request, the transcript in its answer, up to 20 minutes); check its
  price, and how long they keep audio. The privacy policy has to name them.
