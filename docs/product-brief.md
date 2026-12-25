# Salt product brief

Status: agreed direction for v1 (December 2026). Update this file when decisions change.

## One line
Substack for recipe creators: a consistent subscription income for cooking creators,
the way Substack gave writers one.

## Who it's for
- **Creators:** anyone can join, like Substack. Every user sees both the fan and creator
  sides; creator metrics are just empty until you post. Target and recruit established
  cooking creators with big audiences on TikTok, Instagram and YouTube.
- **Fans:** people who already follow those creators and want the full recipes.

## How fans arrive (year one)
Mostly creators bring them: a creator posts a short clip on TikTok or Instagram with
"full recipe on my salt" and a link. Also: name and recipe search in the app, and search
engines (creator and recipe pages exist on the web for SEO). No algorithmic feed in v1.

## Free vs. paid
- Creators choose per recipe: **free**, or **paid**.
- Everyone, even signed out, sees a recipe's overview: title, description, creator and,
  if the video has one, the creator's intro. A paid recipe's ingredients (names too) and steps stay
  locked: for some creators the names are the secret. Video previews are 10 seconds, then a sign-up wall (signed out)
  or paywall (paid recipe). Full rules: `information-architecture.md`.
- Paid value: exclusive recipes, and full versions of clips posted free elsewhere.

## Money
- Creators set their own monthly price, freely.
- Salt takes **10%** of paid subscriptions. Stripe processing fees (about 3%) come on top,
  so creators keep roughly 87%. Say this upfront to creators.
- v1 uses **web checkout** (Stripe Checkout in the browser, US only). Stripe Connect pays
  creators. Launch is iPhone in the US first; Android and
  other countries come after, at prices that cover the store's cut (`stripe-plan.md`, 2026-12-25).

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
Comments on recipes, "I made this" photos, likes and saves. Home's Community tab shows
recipes that creators you follow liked, commented on or saved, if they opted in to sharing.

## Moderation
Open sign-up means reposted or off-topic content. v1 needs Report buttons and an
owner-only takedown tool.

## Before building screens
Set up the design system first: `design-system.md`.

## User flows to design (priority order)
1. Onboarding: sign up, profile, activity-sharing opt-in; creator price and cadence;
   Stripe Connect payouts only when making the first paid recipe
2. Recipe upload: video, ingredients, step marking, free or paid, publish
3. Fan arrival: TikTok link, creator page, preview, web checkout, unlocked
4. Cook mode
5. Home: Community and My content tabs, search, saves folders
6. Community: comments, "I made this" photos, likes

## Out of scope for v1
In-app purchases, algorithmic feed and recommendations, creator email export (pending test),
in-app video editing, live cooking.
