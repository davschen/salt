# Information architecture and UX (v1)

Status: agreed in December 2026. Diagram: `diagrams/sitemap.md`.

## Principles
- **Everyone is both a fan and a creator**, like Substack. There's no separate creator mode;
  creator metrics are simply empty until you post.
- **No algorithmic feed in v1.** There isn't enough activity yet. Home is people you follow
  plus your own content.
- **Web pages for search engines.** Creator and recipe pages also exist on the web so they
  can be found through Google. Expo builds the web version from the same code.

## Bottom tabs
1. **Home**
   - **Community** tab: new recipes from creators you follow or pay, plus recipes that
     creators you follow have liked, commented on or saved (only creators who opted in).
   - **My content** tab: your recipes, a "New recipe" button, and creator metrics.
   - **Search** icon in the top right corner.
2. **Saves**: folders at the top (for example "Weeknight dinners"), an "All" grid below.
3. **Profile** (account and money): subscriptions you pay for, earnings and payouts,
   and a Settings section: Appearance (System, Light, Dark; default System),
   activity sharing, account settings.

## Search
Search creators by name or handle, and recipes by title. Opened from Home's top-right icon.

## Creator page
Header (name, bio, price, posting cadence, Subscribe or Follow button), then one grid of all
recipes, with a lock badge on paid ones. Show the paid catalog size ("142 paid recipes").

## Recipe page
- **Full-screen video.** Swipe up for a sheet with ingredients and steps.
- **Overview, visible to everyone (even signed out):** the first 10 seconds of the video (half, if it is under 20) plus the
  title, description and the creator's intro, if there is one. On a paid recipe the steps and the
  ingredients, names included, need a subscription (owner, 2026-12-22).
- **Comments button** on the video opens its own sheet (comments and "I made this" photos),
  like TikTok.
- **"Start cooking" button** opens cook mode.

## Access rules
| Viewer | Free recipe | Paid recipe |
|---|---|---|
| Signed out | First 10 seconds, then blur and "Create an account to keep watching" | Overview, plus first 10 seconds, then blur and sign-up prompt |
| Signed in, not subscribed | Everything | Overview, plus first 10 seconds, then paywall |
| Paid subscriber | Everything | Everything |

Access is always enforced by the backend (Postgres rules and signed Mux URLs), never only
by the app.

## Cook mode
Opened from "Start cooking". The video plays one step, pauses and shows that step's text,
with Replay and Next. The screen stays awake.

## Creating a recipe
Swipe right from Home (or + in Profile) for your videos. Picking one opens a single screen:
the video stays at the top the whole way through, and only what's under it changes.
1. "Got the recipe written down?": **Paste recipe**, **Type it** or **Skip**. Salt hears, watches
   and splits the video meanwhile, and shows nothing it finds until you've answered.
2. The steps land once, already right: yours placed in the video, or Salt's own.
3. The overview, as fans see it in cook mode: title, description, servings, Subscribers only, Paste
   recipe, "4 ingredients to check" if any, then the steps. Tap any text to change it;
   ingredients are changed in their step. Preview and Publish stay at the bottom.
A step's picture opens it on a loop, to move where it starts. Its ⋯ merges or splits it. After a Skip,
a written recipe can still be pasted for exact amounts. Closing keeps a draft in Profile.

Payouts setup (Stripe Connect identity check) is **deferred** until the first time a
creator makes a recipe paid, so new users aren't blocked at sign-up.

## Creator metrics (My content)
- Paid subscribers and earnings
- Views and saves per recipe
- Preview-to-paid conversion (of people who hit the paywall, how many subscribed)
- Posting cadence streak (are you keeping your promised schedule)

## Notifications
- New recipe from anyone you follow or pay (owner, 2026-12-23)
- Replies to your comments
- For creators: new subscriber, payout sent

## Privacy
Sharing your likes, comments and saves with the Community tab is **opt-in**. Ask during
onboarding with a clear, encouraging prompt; never turn it on by default.

## Moderation (needed because sign-up is open)
v1 minimum: a Report button on recipes, comments and profiles, and an owner-only way to
take content down. Watch for reposted videos from other creators.
