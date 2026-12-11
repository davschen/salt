# Frontend architecture (v1)

Status: being built (Home and recipe creation first). Code layout: `../frontend-conventions.md`. One Expo (React Native + TypeScript) codebase serves fans
and creators (everyone is both), on iOS, Android and the web. Creator and recipe pages must
render on the web for search engines. Screen structure: `../information-architecture.md`.
Backend: `backend-infrastructure.md`. Design system: `../design-system.md`.

```mermaid
flowchart LR
  subgraph entry ["Ways in"]
    link["Link from TikTok, Instagram or Google"]
    launch["App launch"]
    push["Push notification"]
  end

  subgraph tabs ["Tabs (Expo Router)"]
    home["Home: Salt picks, New on salt"]
    saves["Saves: folders and All grid"]
    profile["Profile: subscriptions, earnings, settings"]
  end

  subgraph screens ["Screens"]
    search["Search: creators and recipes"]
    creatorPage["Creator page: header, cadence, recipe grid"]
    recipe["Recipe: full-screen video and overview"]
    cook["Cook mode"]
    newRecipe["New recipe: video, ingredients, free or paid"]
    steps["Step marker: scrub and tap new step"]
    payoutSetup["Payouts setup: first paid recipe only"]
  end

  subgraph ui ["Shared components"]
    player["Video player with 10-second gate"]
    sheet["Swipe-up sheet: ingredients and steps"]
    gate["Sign-up wall and paywall"]
    stepPlayer["Step player: replay and next"]
    social["Comments sheet, I made this photos, likes"]
    report["Report button"]
  end

  subgraph ds ["Design library: src/ui (package-ready)"]
    tokens["Tokens: color, type, spacing, icon sizes, glass"]
    primitives["Primitives: Text, Icon, Button, Badge, Avatar, Sheet"]
  end

  subgraph data ["Data layer"]
    query["TanStack Query hooks (src/data)"]
    mocks["Sample data until Supabase"]
    draft["Draft store (Zustand): recipe being created"]
    supa["Supabase client"]
    session["Auth session in secure storage"]
  end

  subgraph native ["Device features (Expo modules)"]
    expoVideo["expo-video: HLS playback"]
    keepAwake["Keep screen awake"]
    browser["In-app browser: checkout, payouts"]
    picker["Image and video picker"]
    notif["expo-notifications"]
  end

  subgraph backend ["Backend"]
    supaApi[("Supabase API")]
    muxCdn[("Mux CDN")]
    stripePages[("Stripe Checkout and Connect pages")]
  end

  link -->|"deep link or web page"| creatorPage
  link --> recipe
  launch --> home
  push --> recipe

  home --> search
  home --> recipe
  home --> creatorPage
  home --> newRecipe
  saves --> recipe
  profile --> creatorPage
  profile --> payoutSetup
  search --> creatorPage
  search --> recipe
  creatorPage --> recipe
  recipe --> cook
  newRecipe --> steps
  newRecipe -->|"if paid"| payoutSetup

  recipe --> player
  recipe --> sheet
  recipe --> social
  recipe --> report
  player --> gate
  cook --> stepPlayer

  ui --> ds

  player --> expoVideo
  stepPlayer --> expoVideo
  cook --> keepAwake
  gate -->|"paywall"| browser
  payoutSetup --> browser
  newRecipe --> picker
  social --> picker
  notif --> push

  home --> query
  saves --> query
  profile --> query
  search --> query
  creatorPage --> query
  recipe --> query
  newRecipe --> query
  query --> mocks
  query -.->|"later"| supa
  newRecipe --> draft
  supa --> session
  supa -->|"HTTPS"| supaApi
  expoVideo -->|"signed HLS stream"| muxCdn
  newRecipe -->|"direct upload"| muxCdn
  browser -->|"opens"| stripePages
```

## Notes
- **Theme:** light and dark via semantic color variables; the Appearance setting (Profile >
  Settings: System, Light, Dark) switches Uniwind's theme and is saved on device.
- **Design system:** every component is built from the shared tokens and primitives. Build
  the design system before feature screens.
- **State:** server data (recipes, subscriptions, comments, saves) lives in TanStack Query's
  cache, fetched through the Supabase client. Very little global app state is needed: the one store is the
  recipe draft in the create feature. Until Supabase exists, the data functions return sample data.
- **Gates:** the 10-second preview, sign-up wall and paywall are UI only. Postgres access
  rules decide access, and paid videos only play with a signed Mux URL from the backend.
- **Overview:** the creator's intro plus ingredient names without quantities, derived from
  the structured ingredient list. Visible to everyone, including signed-out web visitors.
- **Checkout and payouts:** Stripe Checkout and Stripe Connect onboarding open in an in-app
  browser, then return to the app via deep link and refetch.
- **Cook mode:** the step player seeks to each step's timestamp, pauses at the next one,
  shows the step text, and keeps the screen awake.
- **Web:** creator and recipe pages render on the web (for SEO and for visitors without the
  app). Signed-out visitors get the overview and a 10-second preview, then a sign-up wall.
