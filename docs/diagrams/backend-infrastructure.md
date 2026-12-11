# Backend infrastructure (v1, web checkout)

Status: planned, not built yet. Screen-level rules: `../information-architecture.md`.

```mermaid
flowchart LR
    subgraph client ["Clients"]
        mobileApp["Salt app (Expo, iOS and Android)"]
        website["Salt website (Expo web)"]
    end
    subgraph gateway ["Edge"]
        webHost["Web host: server-rendered pages"]
        supaApi["Supabase API gateway"]
        muxEdge["Mux upload and streaming CDN"]
    end
    subgraph service ["Supabase services"]
        authSvc["Auth"]
        dataApi["Data API"]
        storageSvc["Storage API"]
        paymentsFn["Payments functions"]
        videoFn["Video functions"]
        webhookFn["Webhook handler"]
        notifyFn["Notifications function"]
    end
    subgraph datastore ["Data"]
        pg["Postgres: users, recipes, subscriptions, follows, saves, comments, activity, reports"]
        bucket["Image bucket: covers, avatars, I made this photos"]
    end
    subgraph external ["Third parties"]
        stripe["Stripe"]
        mux["Mux"]
        expoPush["Expo Push"]
    end

    mobileApp -->|"HTTPS"| supaApi
    mobileApp -->|"Uploads, streams video"| muxEdge
    website -->|"Loads pages"| webHost
    webHost -->|"Renders creator and recipe pages"| dataApi
    supaApi -->|"Sign in"| authSvc
    supaApi -->|"Recipes, search, community"| dataApi
    supaApi -->|"Images"| storageSvc
    supaApi -->|"Subscribe, payouts setup"| paymentsFn
    supaApi -->|"Upload, play"| videoFn
    authSvc -->|"Writes users"| pg
    dataApi -->|"Reads, writes with access rules"| pg
    storageSvc -->|"Stores images"| bucket
    paymentsFn -->|"Writes prices"| pg
    videoFn -->|"Writes video IDs"| pg
    webhookFn -->|"Updates subscriptions, video status"| pg
    webhookFn -->|"New recipe, subscriber, payout"| notifyFn
    notifyFn -->|"Reads who to notify"| pg
    paymentsFn -.->|"Stripe: Checkout, Connect"| stripe
    videoFn -.->|"Mux: Upload URLs, signed playback"| mux
    notifyFn -.->|"Expo Push: notifications"| expoPush
    stripe -.->|"Payment webhooks"| webhookFn
    mux -.->|"Video ready webhooks"| webhookFn
```

## Key flows

**Fan subscribes:** app asks payments functions for a checkout link, Stripe Checkout opens
in the browser, Stripe's webhook tells the webhook handler, which records the subscription.
Stripe Connect splits the payment: creator's share to the creator, 10% to salt.

**Creator uploads a video:** app gets a one-time upload URL from video functions and sends
the file straight to Mux. Mux's "ready" webhook marks the recipe as ready.

**Fan watches:** the data API loads the recipe; Postgres access rules check the fan's
subscription. If allowed, video functions issue a signed playback URL and the video
streams from Mux.

**Signed-out web visitor:** the web host renders creator and recipe pages from the data API
so search engines can index them. Visitors see the overview and a 10-second preview, then
a sign-up wall.

**Notifications:** the notifications function sends pushes through Expo Push for new recipes
from creators you pay, new subscribers and payouts. Comment replies trigger it from a
database trigger.

**Search:** Postgres full-text search over creator names and recipe titles, served by the
data API. No separate search service in v1.

**Community activity:** likes, comments and saves are written to Postgres; only users who
opted in to sharing appear in others' Community tab (enforced by access rules).

**Moderation:** reports are stored in Postgres. In v1 the owner reviews them and takes content
down from the Supabase dashboard; a proper admin screen can come later.

## Principles
- Video files never pass through Supabase; Mux stores and streams them.
- Card and identity data never touch salt; Stripe handles them.
- In-app purchases (RevenueCat) come after web checkout.
