# Backend infrastructure (v1, web checkout)

Status: planned, not built yet.

```mermaid
flowchart LR
    subgraph client ["Client"]
        mobileApp["Salt mobile app (Expo)"]
    end
    subgraph gateway ["Edge"]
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
    end
    subgraph datastore ["Data"]
        pg["Postgres: users, recipes, tiers, subscriptions"]
        bucket["Image bucket: thumbnails, avatars"]
    end
    subgraph external ["Third parties"]
        stripe["Stripe"]
        mux["Mux"]
    end

    mobileApp -->|"HTTPS"| supaApi
    mobileApp -->|"Uploads, streams video"| muxEdge
    supaApi -->|"Sign in"| authSvc
    supaApi -->|"Recipes, feeds"| dataApi
    supaApi -->|"Images"| storageSvc
    supaApi -->|"Subscribe, onboard"| paymentsFn
    supaApi -->|"Upload, play"| videoFn
    authSvc -->|"Writes users"| pg
    dataApi -->|"Reads, writes with access rules"| pg
    storageSvc -->|"Stores images"| bucket
    paymentsFn -->|"Writes tiers"| pg
    videoFn -->|"Writes video IDs"| pg
    webhookFn -->|"Updates subscriptions, video status"| pg
    paymentsFn -.->|"Stripe: Checkout, Connect"| stripe
    videoFn -.->|"Mux: Upload URLs, signed playback"| mux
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

## Principles
- Video files never pass through Supabase; Mux stores and streams them.
- Card and identity data never touch salt; Stripe handles them.
- In-app purchases (RevenueCat) come after web checkout.
