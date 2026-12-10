# Frontend architecture (v1)

Status: planned, not built yet. One Expo (React Native + TypeScript) app serves both fans
and creators. Backend details are in `backend-infrastructure.md`.

```mermaid
flowchart LR
  subgraph entry ["Ways in"]
    link["Link from TikTok / Instagram bio"]
    launch["App launch"]
  end

  subgraph router ["Screens (Expo Router)"]
    subgraph fan ["Fan"]
      home["Home: new recipes from subscriptions"]
      creatorPage["Creator page: tiers, cadence, catalog"]
      recipe["Recipe page: video, ingredients, comments"]
      cook["Cook mode: step player"]
      saves["Saves and profile"]
    end
    subgraph studio ["Creator studio"]
      onboard["Onboarding: profile, payouts, price, cadence"]
      upload["Upload: video, ingredients, free or paid"]
      steps["Step marker: scrub and tap new step"]
      dashboard["Dashboard: subscribers, earnings"]
    end
  end

  subgraph ui ["Shared components"]
    player["Video player"]
    paywall["Paywall"]
    stepPlayer["Step player: replay and next"]
    social["Comments, I made this photos, likes"]
  end

  subgraph data ["Data layer"]
    query["TanStack Query hooks: caching, refetch"]
    supa["Supabase client"]
    session["Auth session in secure storage"]
  end

  subgraph native ["Device features (Expo modules)"]
    expoVideo["expo-video: HLS playback"]
    keepAwake["expo-keep-awake"]
    browser["expo-web-browser: checkout"]
    picker["Image and video picker"]
  end

  subgraph backend ["Backend"]
    supaApi["Supabase API"]
    muxCdn["Mux CDN"]
    stripeCheckout["Stripe Checkout page"]
  end

  link -->|"deep link"| creatorPage
  launch --> home
  home --> recipe
  creatorPage --> recipe
  creatorPage --> paywall
  recipe --> cook
  recipe --> player
  recipe --> social
  cook --> stepPlayer
  upload --> steps
  onboard --> dashboard

  player --> expoVideo
  stepPlayer --> expoVideo
  cook --> keepAwake
  paywall --> browser
  upload --> picker

  home --> query
  creatorPage --> query
  recipe --> query
  saves --> query
  upload --> query
  dashboard --> query
  query --> supa
  supa --> session
  supa -->|"HTTPS"| supaApi
  expoVideo -->|"signed HLS stream"| muxCdn
  upload -->|"direct upload"| muxCdn
  browser -->|"opens"| stripeCheckout
  onboard -->|"Stripe Connect onboarding"| browser
```

## Notes
- **State:** server data (recipes, subscriptions, comments) lives in TanStack Query's cache,
  fetched through the Supabase client. Very little global app state is needed.
- **Paywall:** the paywall never decides access itself. Postgres access rules decide, and
  paid videos only play with a signed Mux URL issued by the backend.
- **Checkout:** opens Stripe Checkout in an in-app browser, then returns to the app via deep
  link and refetches the subscription.
- **Cook mode:** the step player seeks to each step's timestamp, pauses at the next one,
  shows the step text, and keeps the screen awake.
- **Open question:** fans tapping a TikTok link may not have the app. Expo can also build a
  web version, so the creator page and checkout could work in the browser first. Decide
  during the fan-arrival flow.
