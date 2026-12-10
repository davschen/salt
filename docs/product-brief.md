# Salt product brief

Status: agreed direction for v1 (December 2026). Update this file when decisions change.

## One line
Substack for recipe creators: a consistent subscription income for cooking creators,
the way Substack gave writers one.

## Who it's for
- **Creators (launch):** established cooking creators with big audiences on TikTok,
  Instagram and YouTube. Invite-only at launch; the owner hand-picks and onboards them.
- **Fans:** people who already follow those creators and want the full recipes.

## How fans arrive (year one)
Creators bring them. A creator posts a short clip on TikTok or Instagram with
"full recipe on my salt" and a link. Salt is the paying and viewing home, not a
discovery destination yet.

## Free vs. paid
- Creators choose per recipe: **free**, or **paid** (fans see a preview, then a paywall).
- Paid value: exclusive recipes, and full versions of clips posted free elsewhere.

## Money
- Creators set their own monthly price, freely.
- Salt takes **10%** of paid subscriptions. Stripe processing fees (about 3%) come on top,
  so creators keep roughly 87%. Say this upfront to creators.
- v1 uses **web checkout** (Stripe Checkout in the browser, US only). Stripe Connect pays
  creators. Apple and Google in-app purchases (via RevenueCat) come after.

## Ownership
Salt keeps the audience; creators can't export subscribers.
Open question: test offering email export with the first creators, since established
creators often expect to own their audience.

## Retention
- Creators commit to a posting cadence (for example "new paid recipe every Tue and Fri"),
  shown publicly on their page.
- The paid back catalog grows over time; show its size prominently ("142 paid recipes").

## Recipe format
Video-first, minimal text. Each recipe has:
- a finished video (edited elsewhere, then uploaded)
- a structured ingredient list
- step timestamps, each with one short line of text
- a title and a cover picked from a video frame (assumed; confirm)

Making step marking nearly effortless is the hardest UX problem: creators scrub the video
and tap "new step". Possible later help: suggest steps from Mux's auto-captions.

## Cook mode
Step-by-step playback: the video plays one step, pauses, and shows that step's written
text, with **Replay** and **Next** buttons. Screen stays awake.

## Community
Comments on recipes, "I made this" photos, likes and saves.

## User flows to design (priority order)
1. Creator onboarding: invite, profile, Stripe Connect payouts, price, posting cadence
2. Recipe upload: video, ingredients, step marking, free or paid, publish
3. Fan arrival: TikTok link, creator page, preview, web checkout, unlocked
4. Cook mode
5. Fan home: subscriptions, saves, new recipes
6. Community: comments, "I made this" photos, likes

## Out of scope for v1
In-app purchases, discovery and recommendations, creator email export (pending test),
in-app video editing, live cooking.
