# salt

A "Substack for recipe creators": a video-first recipe app where creators set their own
subscription price. Expo (React Native) app with a Supabase, Mux and Stripe backend.

- Contributing (people and AI agents): start with [`AGENTS.md`](AGENTS.md), then
  [`docs/handoff.md`](docs/handoff.md).
- Progress: [`docs/mvp-progress.md`](docs/mvp-progress.md).
- All docs: [`docs/README.md`](docs/README.md).

```bash
npm ci
npm run check                                   # typecheck, lint, format, tests
EXPO_PUBLIC_DATA=sample npx expo start --web    # run on sample data
```
