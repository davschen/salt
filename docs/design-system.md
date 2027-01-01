# Design system

Status: **not set up yet. Do this before building feature screens.**
Library: **React Native Reusables, styled with Uniwind** (Tailwind v4 for React Native). Uniwind replaced NativeWind at setup because it supports Tailwind v4 and the current Expo SDK; Reusables supports both.

## Why first
Every screen (recipe page, creator page, cook mode, saves) reuses the same buttons, cards,
sheets, grids and type. Building those once, from shared tokens, keeps the app consistent
and makes UI tasks small and mechanical, so more of them can go to DeepSeek.

## Requirements for salt
- **Universal:** iOS, Android and web from the same components. The web matters because
  creator and recipe pages must be indexable by search engines.
- **Modern look, but ours:** a distinctive food brand, not a generic template.
- **Agent-friendly:** conventions AI coding agents know well, with source code in our repo.
- **Expo Router and the new React Native architecture** supported.

## Library: React Native Reusables + Uniwind (Tailwind)
- shadcn/ui's approach brought to React Native: components are copied into our repo, so we
  own and restyle them instead of fighting a black-box library.
- Universal: components work on Android, iOS and the web.
- Accessible by default: built on RN Primitives (a React Native port of Radix UI).
- Styled with Tailwind classes via NativeWind, and shadcn conventions are widely known by
  AI models, which helps both Claude and DeepSeek.

Supporting pieces: Reanimated and Gesture Handler for motion, @gorhom/bottom-sheet for the
recipe swipe-up sheet and comments sheet, expo-video for playback.

## Alternatives considered
- **HeroUI Native:** the most polished components out of the box, on Tailwind v4 via Uniwind.
  But it's mobile-only; the web uses a separate HeroUI React package with a different styling
  engine, so salt's web pages would need a second set of components.
- **gluestack-ui:** free copy-in components on NativeWind with web support and an MCP server.
  A close second; less of a de facto standard than shadcn's conventions.
- **Tamagui:** one design system for web and native with a performance compiler, at the cost
  of more configuration and build complexity. Revisit only if performance becomes a problem.
- **React Native Paper:** Material Design look; doesn't fit a custom food brand.

## Note
Salt's signature screens (full-screen video, swipe-up sheet, step player, step marker) are
custom regardless of library. The design system supplies the tokens and building blocks
they're made from.

## Brand direction
"Gallery": an editorial, art-book feel. Big Instrument Serif display type set in caps, calm
Inter for everything else, a cream and espresso-brown palette, pill buttons, soft corners.
The food videos supply most of the color; espresso brown is the single action color in light
mode and cream is the action color in dark mode. Iterated on the "Salt design canvas"
artifact and synced to the app on 2026-12-10.

### 15. Subscriber look (meal calendar, 2026-12-20)
Paid recipes you're subscribed to carry a gold accent wherever they're planned, so subscriptions
feel like something you have. Tokens: `subscriber` (gold, for labels, borders and dots; 4.5:1 on
background, surface and its fill) and `subscriber-fill` with `-subtle` and `-strong` borders.
- Calendar cards: 2 border in `subscriber`, the meal label in `subscriber`, the creator's xs
  avatar beside it. Add-drawer covers: 2 `subscriber` ring. Month dots: `subscriber`.
  Grocery tags: the recipe name in `subscriber`.
- Locked (subscription ended): no gold; the cover is dimmed under a `scrim` at 50% with a dark
  Locked badge, the title in `text-subtle`. Tapping offers Resubscribe.

## Light and dark mode
Salt supports both a light theme (warm cream) and a dark theme (deep warm brown).

**Who controls it**
- Setting lives in **Profile > Account > Appearance**, a menu, with three options:
  **System** (default), **Light**, **Dark**.
- **System** follows the phone's setting and switches live when the phone switches.
- The choice is saved on the device (local storage) and applied before the first screen
  renders, so there's no flash of the wrong theme on launch.
- app.json sets `"userInterfaceStyle": "automatic"` so native elements (keyboard, status bar,
  system sheets) match.
- Web follows the browser's `prefers-color-scheme` unless the signed-in user chose Light or
  Dark.

**How the design system supports it**
- Every color is a **semantic token** with two values, light and dark, defined in
  `src/global.css` under `@layer theme { :root { @variant light {...} @variant dark {...} } }`.
  Tailwind classes come from the names (`--color-background` is `bg-background`).
- The appearance setting (`src/lib/appearance.ts`) switches the active set with Uniwind's
  `setTheme('system' | 'light' | 'dark')` and saves the choice on the device. Nothing else in
  the app knows which theme is on.
- Components and screens use semantic classes only and never write `dark:` color variants
  or raw colors, so every new screen supports both themes automatically.
- Changing a color means editing its two values in `global.css`, nothing else.
- Shadow tokens are variables too, and resolve to none in dark mode.
- Every screen is reviewed in both themes before it's considered done.

## Atoms (set up first)
The five atoms are typography, color, radius, spacing and shadow; control sizing and the
optical padding rule sit on top of them.
All of these are defined as tokens. Screens and components use tokens only: no raw hex colors,
pixel sizes, font names or shadow values anywhere else.

### 1. Typography
- **Display, title and wordmark: Instrument Serif** (`@expo-google-fonts/instrument-serif`),
  weight 400. Display and title are always set in **all caps**; the wordmark is lowercase.
- **Everything else: Inter** (`@expo-google-fonts/inter`), weights 400, 500, 600.
- **Serif optical alignment:** Instrument Serif glyphs carry more left side bearing than Inter,
  so serif lines start 0.045em to the left (`serifInset(fontSize)` in `src/lib/optical.ts`,
  applied as marginLeft) to share a visual left edge with sans text.

React Native's letterSpacing is in points, so tracking is stored per style in points.

| Token | Font | Size / line height | Weight | Tracking | Case |
|---|---|---|---|---|---|
| display | Instrument Serif | 68 / 62 | 400 | -2 | caps |
| title | Instrument Serif | 44 / 42 | 400 | -1.3 | caps |
| wordmark | Instrument Serif | 32 / 30 | 400 | -2.56 (-0.08em, very tight) | lowercase |
| heading | Inter | 24 / 30 | 500 | -1 | as written |
| subheading | Inter | 20 / 24 | 500 | -1 | as written |
| stat | Inter | 22 / 28 | 400 | -0.8 | numbers in a stats row (Profile) |
| body | Inter | 16 / 22 | 400 | -0.48 | as written |
| field | Inter | 16 / none | 400 | -0.48 | body in a field of one line (`text-field`): with a line height iOS sets the text low |
| body-strong | Inter | 16 / 22 | 500 | -0.48 | as written |
| label | Inter | 14 / 18 | 600 | -0.28 | as written |
| label-regular | Inter | 14 / 18 | 400 | -0.28 | as written: beside a label, as big but lighter (a step's seconds) |
| caption | Inter | 13 / 17 | 400 | -0.13 | as written |
| badge | Inter | 12 / 16 | 600 | -0.24 | as written |
| button | Inter | per control size (body or label) | 500 | same as body / label | as written |

Font tokens: `font-display` (Instrument Serif), `font-heading` and `font-body-strong` and
`font-button` (Inter 500), `font-body` (Inter 400), `font-label` (Inter 600).

### 2. Color
Semantic tokens; text contrast checked against WCAG AA (4.5:1 for normal text).

| Token | Light | Dark | Use |
|---|---|---|---|
| background | #F4ECE0 | #1A1613 | App background |
| surface | #FBF6EE | #241F1B | Cards, sheets |
| secondary | #DDD6CC | #332C26 | Secondary buttons, segmented controls, media placeholders |
| action | #1A1613 | #E9DFD1 | Primary buttons, paid badge (dark mode's background in light, cream in dark; the owner, 2026-12-23) |
| on-action | #F4ECE0 | #2A211B | Text on action (9.9:1 light) |
| on-secondary | #1F1A17 | #F4ECE0 | Text on secondary |
| text | #1F1A17 | #F4ECE0 | Primary text |
| text-muted | #5A524C | #CFC6BB | Secondary text (6.5:1 light) |
| text-subtle | #6B635C | #A39A90 | Captions, metadata (4.5:1+ / 6.5:1) |
| danger | #A1281E | #F08A7E | Destructive actions, errors |
| like | #E5343F | #FF4752 | A liked heart (filled) and its burst of hearts; nothing else |

Destructive actions (delete account, delete folder) use the `danger` Button variant: the
secondary pill with its label and icon in `danger`. Never a danger-filled pill.

**Border tokens.** Every fill (background, surface, secondary, action) has two:

- `<fill>-subtle`: barely perceptible, about 1.13:1 against its fill. Outlines cards and
  every CTA (all CTAs carry their fill's subtle border), and quiet dividers.
- `<fill>-strong`: reads as a standalone divider. About 1.6:1 on the light-mode fills
  (softened by the owner), about 1.9:1 in dark mode and on the action fill.

| Fill | Light subtle / strong | Dark subtle / strong |
|---|---|---|
| background | #E6DED3 / #C4BCB3 | #26221E / #4A4641 |
| surface | #EDE8E1 / #C9C4BE | #2E2924 / #514C46 |
| secondary | #D0C9C0 / #B0A9A1 | #3C352E / #5D564E |
| action | #26221E / #4A4641 | #DDD2C4 / #AFA193 |

Classes: `border-surface-subtle` for an outline, `h-px bg-surface-strong` for a divider.

**One exception (owner, 2026-12-10):** between options inside one group (for example Free and
Paid under "Who can watch"), the divider uses the fill's `subtle` border and is inset to the
option text, not full width. Dividers between rows and sections stay full width.

**In a sheet with rows (owner, 2026-12-23):** two `strong` ones run edge to edge, under the title and above the buttons at the end. Between the
rows they're `subtle` and stop at the content's edges, 20 from both sides.

**A sheet that hugs its content is as roomy at the bottom as at the top (owner, 2026-12-24):** 37 from the sheet's edge to the title's letters, and to its
last button. `Sheet` does the bottom (6 on an iPhone with a home indicator, which keeps 31 free by itself; 20 on one without). Yours to do: `gap-1` (4)
between the title and its line of text, 16 above the buttons.

**Everywhere else dividers run the full width of their container**, with no inset at either end.
Pad the content rows, never the divider. Dividers between screen sections cancel
the screen padding so they run edge to edge of the phone.

### 3. Radius
| Token | Value | Use |
|---|---|---|
| sm | 8 | Badges, small chips |
| md | 14 | Inputs |
| lg | 20 | Cards, recipe tiles |
| xl | 28 | Sheets (top corners), modals |
| full | 9999 | **All buttons (pills)**, avatars, tags |

### 4. Spacing
Base unit **4**. Scale: 0, 1 (4), 2 (8), 3 (12), 4 (16), 5 (20), 6 (24), 8 (32), 10 (40),
12 (48), 16 (64). Default screen padding: 5 (20). Default gap between cards: 3 (12).

### 5. Shadow (depth only)
**No drop shadows by default.** A shadow means "this is floating above other content", so
it's used only for real layers: bottom sheets, modals, menus and popovers, toasts. Cards,
tiles, buttons, badges and inputs are flat; they separate from the background with surface
color and their fill's subtle border.

| Token | Use | Light mode | Dark mode |
|---|---|---|---|
| overlay | Bottom sheets, modals | 0 -8 32 rgba(31,26,23,0.14) | none |

`--shadow-float` is for menus, bars and toasts: a tight one and a wide one (0 2px 6px at 10%, 0 12px 32px at 20%; in dark, black at 40% and 50%).
Take it with `useFloatShadow`, not a class.
`--shadow-page` is the soft one on the left edge of a page that slides over a video (-8px 0 32px at 28%; in dark, black at 50%).

**What floats at the bottom is one stack (owner, 2026-12-24):** from the tab bar up, the bar (Continue cooking or Subscribe, never both), then the toast,
12 between all of them. They come up from 24 below on a soft spring as they fade in, and go the same way, whatever ends them. A drag past 24, or a flick,
takes off what's temporary; the Continue bar isn't.

In dark mode, layers are shown with a lighter surface and a border instead of shadows; what floats keeps its shadow, in black.

**Cook mode's own motion (owner, 2026-12-25):** it grows out of the Continue bar and goes back into it, 500 ms both ways, `bezier(0.25, 1, 0.5, 1)`, over a Home that stays at its full size. In the last 40% the
dark page takes the bar's colors, and the bar's border comes in on the edge of what shrinks. From anywhere else it slides up and down with the same time and curve. Reduce Motion: a fade.

**A planned start on the bar (owner, 2026-12-25):** from 15 minutes before until it's missed it stands on `timer-due`, with the ink that reads best on it, turning in 300 ms. Missed, it's plain again, with the calendar page for
the pot. A plan that waits for a new time is dimmed as finished steps are, without checks.

**Where you are and what's done, in cook mode's Overview (owner, 2026-12-25):** your row stands on `secondary` from edge to edge. A finished step: its words `text-subtle`, its picture under the background at 55%, with a
cream circle of 24 (`action`) and a dark check of 14 in the middle (`StepTick`).

### 6. Control sizing
Heights are fixed tokens so controls line up across screens.

| Token | Height | Horizontal padding | Text style | Shape |
|---|---|---|---|---|
| badge | 30 | 12 | badge: 13 / 16, weight 600 | pill |
| icon-button | 36 | — | 20px icon | circle |
| icon-button on media (glass) | 30 | — | 20px icon | circle, matches badge height |
| icon-button in a header (glass, `bar`) | 44 | — | 24px icon | circle, matches the system's header buttons |
| button-sm | 36 | 14 | label size, button weight | pill |
| button-bar | 44 | 18 | body size, button weight | pill, in a native header |
| button-md | 48 | 20 | body size, button weight | pill |
| button-lg | 56 | 24 | body size, button weight | pill |
| input | 48 | 14 | body | radius md |

**Tertiary** (owner, 2026-12-24): a button without a fill or a border, for the way past a question (Skip, Not now). Under a main
button it's `md`, 4 below. Never the only way on, and never two of them together. Borders are always solid: no dashed or dotted ones.

### 7. Optical padding with icons
An icon's drawn shape sits inside an invisible box with built-in empty space, so the side of
a component with an icon looks more padded than the side with text. Rule: **the visible gap
from the component's edge to its content must be the same pixel value on both sides**, and
the same as the icon-less version.

- Measure padding to the icon's **visible glyph**, not its bounding box.
- So the icon side's padding = the normal horizontal padding minus the icon's built-in inset.
  Our icons (Lucide, the set React Native Reusables uses) are drawn on a 24-unit grid with a
  2-unit inset, so inset = icon size × 2/24 (16px icon: about 1.5px; 20px icon: about 2px).
  Sizes and strokes are fixed in section 11.
- Example, button-md (padding 20) with a 16px leading icon: left padding about 18.7, right padding 20.
- Build this into the shared padding logic of any component that takes an icon, so no screen
  ever hand-tunes it.

### 7b. Loading (buttons that wait on the server)

Same shape, fill and width as the button at rest. A spinner in the label's color replaces the label
(the label stays laid out, invisible, so nothing shifts). Taps are ignored while loading, and
screen readers hear "busy". Used by sign-in, publish, subscribe, cancel and payouts.

### 8. Disabled states (one rule, everywhere, forever)
- **Look:** a disabled control keeps its shape and size, so nothing shifts when it turns on. It
  takes the `secondary` fill with `secondary-subtle` border, and its label and icon turn
  `text-subtle`. This is the same for every variant (primary, secondary, icon button); a tertiary
  button keeps no fill and only its text turns `text-subtle`. Never lower opacity: it looks
  different on every background and lets video show through.
- **Behavior:** a disabled control is never silent. Tapping it shows one short line next to it
  saying what's missing ("Describe Step 2 first", "Add a title first"), and where it can, takes
  you there (opens that chapter's description, focuses the title).
- **Disabled, not hidden:** hide a control only when it can never apply on that screen.
- **Pressed** (Button, IconButton): while held, the button shrinks to 97% and a 10% scrim covers its fill (label and icon stay on top). Disabled buttons press the same way, since they still take taps to say what's missing. Native buttons (`NativeIconButton`, menus) keep the system's own.
- **Haptics** (`haptic` in `@/ui`): `select` choosing or moving between options (tabs, save, checkbox, chapter, Back); `tap` ordinary buttons (secondary and icon buttons, play/pause); `commit` main actions (primary buttons, Next step); `warning` destructive or not possible yet (danger buttons, disabled taps, confirmed deletes); `success` finishing (cook Done, published); `error` failures; `like` a firm tap, then a soft flurry with the hearts. Buttons pick theirs by variant; pass `haptic` to change it.
- On video, the same rule uses the dark token set, like everything else on video.

### 9. Required fields
- A form row with its own label (like Title on the publish page) marks a required field with an
  asterisk after the label: "Title *". The placeholder stays plain.
- A field shown with only a prompt (the chapter descriptions over video) ends its placeholder
  with " (required)", for example "What do you do in this step? (required)".
- Optional fields carry no marker.

### 10. Controls on top of video
The owner's rules for sound and full screen, 2026-12-24:
- **One look:** a small dark circle, 30 across with a 44 tap area: `glass-dark` with its border, a 16 icon in `on-glass-dark`
  (`IconButton variant="glass"`). Never Apple's glass for these two, and never light glass. A time on the video has the same fill.
- **One place:** bottom right, 12 from the edges. In cook mode top right, on the card and on the full screen: its bottom has the step
  bar, and often the video's own words. Full screen takes the corner, sound sits 8 to its left.
- **The icon says how it is now:** a crossed-out speaker is silent. The screen reader's label says what a tap does.
- **What plays by itself while you browse starts silent** (Home, the overview's intro, a new recipe). What you opened to watch
  starts with sound (a recipe, a step you're editing, cook mode).
- **A button only where it's needed:** whatever starts silent, and cook mode. The full-screen recipe feed has none: a tap pauses,
  and the phone's own buttons do the volume.
- **A tap on the video itself** turns the sound on only where a tap does nothing else (the overview's intro).
- **It remembers:** while browsing there's one setting for all of it, silent again when the app is closed. Cook mode has its own,
  kept for next time.

Everything else:
- No gradient behind the top bar: the buttons carry
  a faint, wide shadow instead (0 4px 24px, espresso at 40%). This is the one place a shadow
  isn't a layer, because video gives no reliable contrast.

### 10b. Timers (cook mode, 2026-12-22)
- One colour rule for every timer, pill and full-size alike: `secondary` until the last minute,
  then a gradual change over 60 seconds to `timer-due` (#E8743B), then `timer-done` (#474B22, a deep olive)
  at zero. Nothing else in the app uses these two.
- Text and ring are `on-timer-light` (cream) or `on-timer-dark` (ink), whichever reads better on
  the fill at that moment: cream on dark, ink on orange, cream on olive (`timerColors` in
  `src/lib/timers.ts`).
- The clock icon wiggles in the last minute. At zero a pill's ring is full with a check in it ("Simmer Done"),
  and it pulses until tapped; with reduced motion only the colour changes.
- The full-size timer is a square card on `surface`, as wide as the video it stands in for (the
  screen less 20 either side): an 8-thick ring that empties, its label, the time in `display` and
  when it's ready inside, 14 apart; the small video and an icon-only Pause (44, filled, no background) in the bottom
  corners. Swapping with the video, the video shrinks into its corner and grows back.
- Done, the card says so itself (owner, 2026-12-24; `DonePanel`): it turns `timer-done` in 300 ms while the ring fills once in 600, at
  78% of the ink; inside, what it was ("Simmer", label), "Done" (`display`), how long ago (`caption`) and "+1 min" (36 high, `on-timer-dark` at
  28% behind it). No video and no Pause with it. It takes you there once from anywhere in cook mode, but not under your finger or while a sheet,
  a picker or a question is open; the big button then takes no taps for half a second. The first touch stops the alarm.
- Under an hour a timer counts down ("4:10"); longer, it says when it's ready ("3:45 PM").

### 11. Icon sizes (four, no others)
| Size | Stroke | Use |
|---|---|---|
| 16 | 1px | Inside badges and small buttons, checkboxes, inline with caption text |
| 20 | 1.25px | Default: buttons, list rows, small controls on video (volume) |
| 24 | 1.5px | Top bar, tab bar, controls on video (back, close) |
| 28 | 1.75px | Primary actions on content: like, cooked it, save, the video side rail |

- Every icon is drawn on a 24-unit grid with a stroke of 1.5 units, so the stroke scales with
  the size (stroke = size / 16). Never set a stroke per size, and never use an in-between
  size (12, 18, 22, 26): round to the nearest of the four.
- Selected or on states fill the shape rather than thickening the stroke.
- In the app: Lucide with `strokeWidth={1.5}` and `absoluteStrokeWidth` off (its default),
  wrapped in one Icon component that only accepts 16, 20, 24 or 28 (and 12, with a line of 2, by a step's seconds).
- Logos and filled glyphs (the salt cube, the play triangle) are not icons and keep their own
  sizes.
- **The logo is the wordmark, always with its period, the salt cube, and always the drawing** (`supabase/functions/_shared/wordmark.ts`), never typed (owner, 2026-12-26). In sentences it's "Salt" with a capital S; only the logo is lowercase.
- **In the middle of something, the logo moves 7.2% of its width to the right and 9% of its height up** from its true middle (owner, 2026-12-26: "centered doesn't feel centered"): the letters are what's centered, and the cube hangs out. At a left edge, the s lines up with the text.
- App icon and opening screen (owner, 2026-12-26): the wordmark, cream `#F4ECE0` on the dark mode background `#1A1613`, moved as above. 70% of
  the tile wide (`assets/salt.icon` on iOS, no glass or shadow; Android 70% of what its circle leaves); 150 wide on the opening screen, the same
  in light and dark. `node scripts/icons.mjs` draws them all. There is no other mark: the shaker is gone.

### 12. Glass (light and translucent)
- A third kind of fill for small things that sit on video or photos: badges and icon buttons
  such as the volume button and the Paid badge.
- `glass`: surface cream at 72% opacity with a 12px background blur; `glass-subtle` border:
  white at 45%; `on-glass` text and icons: ink (#1F1A17). The same in light and dark, because
  what's behind it is the video, not the theme.
- `glass-dark`: ink at 48% with the same blur; `glass-dark-subtle` border: white at 16%;
  `on-glass-dark` text: cream (#F4ECE0).
- Only on media. On solid backgrounds use the normal fills.
- `glass-dark` is ink at 66% (raised from 48% on 2026-12-12: the lowest value that keeps the Free badge at 4.5:1 over white).
- Every badge is glass: Paid and Pick light, Free dark. Icon buttons on media (sound, full screen) are
  dark glass (section 10), since 2026-12-24.

## Components: the rule of two
- **No component is added up front.** Components join the design system only when needed.
- **Used once:** it stays inside the feature that uses it, built from atoms only.
- **Used twice or more:** promote it into the design system (`components/ui/`), make both
  places use the shared version, and list it below.
- When promoting, generalize only as much as the real uses need. No speculative props.
- React Native Reusables components are added through its CLI only when the rule of two
  calls for them, then restyled with our tokens.

## Component registry
| Component | Added | First used in |
|---|---|---|
| Avatar | 2026-12-10; in `src/ui` 2026-12-11 | Home feed cards, recipe view (creator row, comments) |
| Badge | 2026-12-11, in `src/ui` | Home feed cards, recipe creation (camera roll) |
| AccessBadge | 2026-12-31, in `src/ui`: Free or Paid on a recipe's picture | Home, creator page, Profile |
| Text | 2026-12-11, in `src/ui` | Every screen (type styles and tones; serif inset built in) |
| Icon | 2026-12-11, in `src/ui` | Every screen (sizes 16, 20, 24, 28 only; 12 for the clock by a step's seconds) |
| Button | 2026-12-11, in `src/ui` | Every screen (sm, md, lg; primary, secondary; disabled rule built in) |
| IconButton | 2026-12-11, in `src/ui` | Top bar, tab bar, controls on video (plain, secondary, glass) |
| Divider | 2026-12-11, in `src/ui` | Every screen (full width; inset only inside an option group) |
| NativeIconButton | 2026-12-19, in `src/ui`: the system's round icon button on iOS (Liquid Glass on 26, bordered before; `dark` on video), our secondary IconButton elsewhere | Cook mode Close and Full recipe |
| IngredientLine | 2026-12-23, in `src/ui` | An ingredient in a list: name in sentence case, amount on the right in `label` (owner, 2026-12-23): cook mode, new recipe |
| StepRow, StepPicture | 2026-12-23, in `src/ui` | A step in a recipe's overview (picture, name, words): cook mode's overview, new recipe |
| TopBlur | 2026-12-30, in `src/ui`: what's under the clock, blurred and in the page's color, thinning out downwards | Every page that scrolls (`Page`), Home, the gallery, new recipe |
| Swap | 2026-12-19, in `src/ui`: swaps content when a value changes (blur, fade, 24 slide; from the right when it goes up); dark blur, for on-video screens | Cook mode step, player step line |
| Paywall | 2026-12-20, in `src/ui`: over a paid video at the end of its free 10-second preview: heavy blur and dim as it stops, then "Subscribe for more" (title), "The full video is only available for paid subscribers of <creator>." (muted, 8 under), Subscribe · $price/month (24 under) | Player, Home card |
| PlayBadge | 2026-12-20, in `src/ui`: the play button over a paused video; disc then glyph come into focus (blur 10 to 0, fade, slight scale) on pause, reverse on play | Player, cook mode, new recipe (chapters, details) |
| Sheet | 2026-12-11, in `src/ui`; `onGone` says when it has left the screen, and anything else native waits for that; native since 2026-12-14 (`@expo/ui` BottomSheet: system grabber, swipe and tap outside to close; `size="tall"` for long lists) | Who cooked it, comments, recipe, save to folder, new collection, edit profile, payouts |
| OnVideo | 2026-12-11, in `src/ui` | Chapters screen: forces the dark token set on video |
| ask | 2026-12-23, in `src/ui`: iPhone's alert, for "are you sure?" | Delete (recipe, draft, comment, account), sign out, cancel subscription, block, take down, leaving a changed recipe |
| HoldMenu | 2026-12-23, in `src/ui`: press and hold something for the system's menu (iOS: the router's link menu); a `Menu` card elsewhere | A planned recipe (Move, Remove) |
| NotHere | 2026-12-26, in `src/lib` | In place of a recipe or page that's gone ("Go to Home") or can't be reached ("No connection", "Try again"): `subheading`, 16, a secondary button, in the middle. Always with a way out, also while it loads |
| TimerPill, DonePanel | 2026-12-22, in `src/features/cook`: a running timer (36 high, emptying ring, label, time) and the timer's card at zero. Colours in "Timers" | Cook mode (moves to `src/ui` with its second home) |
| ContinueBar | 2026-12-22, in `src/features/cook`: 56 high, `surface`, radius lg, in the stack (`Floating`); icon or timer ring, what's next (label), recipe title (caption), chevron. Takes the timer colours | Home, Calendar, Profile (from the root) |
| ChapterBar | 2026-12-12, in `src/ui` | The player, cook mode, the step screen. With `scrub` you drag it: 44 to a finger, thicker while held, the time over the finger; in a looping step that step takes the whole bar meanwhile. No other swipe may take over a drag that starts on it |
| MediaTile | 2026-12-12, in `src/ui` | Creator page |
| TileTitle | 2026-12-30, in `src/ui` | A title in a tile's picture, with its fade: MediaTile, your own recipes and drafts |
| Checkbox | 2026-12-13, in `src/ui` | New recipe steps (intro), Save to folder drawer |
| Toast | 2026-12-22, in `src/ui` (`toast()`, `ToastHost` at the root) | Draft saved: a `surface` pill at the top of the stack, 4 seconds (not counting while held), one optional action, one at a time; drags away down or to a side |
| ProgressBar | 2026-12-19, in `src/ui`; `strip`: 2 high, square, edge to edge over video | Uploads still running after publish: Home's uploading card, Profile tiles |
| HeartBurst | 2026-12-19, in `src/ui` | Liking in the player rail and on feed cards: filled hearts in `like` red shoot left (on Home up, `way`) and fade (still with Reduce Motion) |
| BarFade | 2026-12-24, in `src/ui` | Behind the step bar on a video's card (cook mode, the step editor): `scrim`, 72 high, nothing to 70%, even under the bar |
| LockedWords | 2026-12-24, in `src/ui` | Where words are that only subscribers read: one still bar, `secondary`, 14 high (the card in cook mode, the comments sheet). Never blurred words |
| Unroll, UnrollChevron, useUnroll | 2026-12-24, in `src/ui` | A list that opens in place under its row (ingredients in cook mode, Anytime on the calendar, a stretch that's done): it unrolls as it fades in, 300 ms, and back in 220; with Reduce Motion it only fades |
| Skeleton, SkeletonGrid | 2026-12-19, in `src/ui` | Loading states: Home feed cards, Saves and collection grids, creator page (breathes; still with Reduce Motion) |
| Thumb | 2026-12-19, in `src/ui` | A recipe's poster frame from Mux (disk-cached), or the sample stand-in: Saves, collections, creator tiles |
| Menu | 2026-12-19, in `src/ui` (second use) | Profile ⋯ (edit, share), your own recipe ⋯ on video (edit details, delete in danger) |
| Segmented | 2026-12-20, in `src/ui`: our segmented tabs on every platform, 40 high, body text: the chosen option a step darker than its track: light mode `secondary` on a white (`surface`) track, dark mode `background` on a `secondary` track (the owner prefers these to iOS's own) | Calendar (Week / Month, Shopping for), add drawer (Breakfast / Lunch / Dinner); `look="menu"` (iOS pop-up button in a settings row): Earnings free trial |
| CameraPlusGlyph | 2026-12-24, in `src/ui`: Lucide's camera with a plus in its open corner, for `Icon` | The page after cooking: the place for your photo, and "Add your photo" |
| CalendarGlyph, CalendarPageGlyph | 2026-12-20, in `src/ui`: Lucide-style glyphs for `Icon`. CalendarGlyph: a calendar with a plus; filled, a solid calendar with its header line and a check cut out (it's on your calendar). CalendarPageGlyph: the Calendar tab | Calendar-add button (Home card, player rail), tab bar |
| Toggle | 2026-12-21, in `src/ui`: the platform's switch, on in `action` (knob `on-action`), off track `secondary-strong`; the trailing part of a list row | Publish (Email this to my subscribers), Emails page |
| Placeholder | 2026-12-23, in `src/ui` | Wherever a picture or video hasn't loaded, or there is none: a plain `secondary` box with an image icon (`text-subtle`). Under light text (tiles with a title or a time on them) and over full-screen video it sits in `OnVideo`, so it's the dark one. `Thumb` and `Video` draw it themselves |
| Video | 2026-12-23, in `src/ui` | Every video: its poster or the placeholder until the first frame, then a short fade |

**Avatar.** A circle showing the person's photo; without one, their initials in Instrument Serif
caps on the `secondary` fill with its `subtle` border and `on-secondary` text. Two initials
("Maria's kitchen" → MK), one at the smallest size. Sizes: xs 24 (feed cards), sm 32 (creator
rows, comments), md 40, lg 64, xl 96 (profile). Initials are about half the avatar's size.

**Badge.** A 30px pill, 13px semibold label, optional 16px leading icon with optical padding
(10 on the icon side, 12 otherwise). Variants: Paid (`glass`), Free (`glass-dark`). `small` is 24 high with 8
of room, for pictures three to a row.

**Free or Paid** (`AccessBadge`, owner, 2026-12-31). Every recipe's picture says it, top left, 8 from both
edges: Home, creators' pages, your Profile (small; drafts say Draft in the same place). Search's picture is too
small, so the line under the title says it. Calendar, notifications, Earnings and the drawer stay without. It
says what the recipe is, not what you may do, and VoiceOver reads it after the title.

### 14. Spacing guides (2026-12-19)
One rhythm per surface, so gaps never drift screen to screen.
- **Every page scrolls,** also when it all fits (owner, 2026-12-24): it gives under your finger instead of standing still. That's what a `ScrollView` does unless you switch `alwaysBounceVertical` or `bounces` off, so don't.
  Not what's a stage rather than a page: the feed, the full-screen video, a step's video and buttons (its words do).
- **No page is cut off at the top** (owner, 2026-12-30). It scrolls up to the phone's edge and goes into a light blur under the clock (`TopBlur`): softly blurred and
  about half in the page's own color at the edge, nothing at the lower end, never a line (lighter since 2026-12-31). **Over an empty page it can't be seen**: each
  point is the page's `background`. It reaches 12 below the clock, or below the buttons and the title that float there. With the page at its top there's nothing to
  see. Every new page that scrolls is a `Page` (`lib/page.tsx`), which does all of this. With Reduce Transparency, and on Android, only the color.
  Stays as it is: Calendar's title and days, cook mode, full-screen video, sheets, pages that don't scroll, and Stripe's page (Payouts).
- **Pull down to refresh** (owner, 2026-12-31), the same on Home, a creator's page, your Profile, Calendar, Notifications, Earnings and Subscribers
  (`usePull`, `lib/pull.tsx`): iOS's own wheel in `text-muted`, under what floats at the top, at least half a second, one light tap as it starts. It asks for
  the first page again, and what's there stays until it comes. After 10 seconds, or with no connection: the toast "No connection" with "Try again", which
  stays until the connection is back and then loads by itself. Not on a full-screen video, in cook mode, New recipe or sheets.
- **Home feed.** One list, the newest first, with no heads (owner, 2026-12-29). The first video starts right under the bar and every
  card ends with 48 (`pb-12`). **The bar gets out of the way** (`home/hiding-bar.ts`): it goes with your finger, point for point, as you
  scroll down and comes back as soon as you scroll up; stopped halfway, it goes to the nearer end in 200 ms, and near the top it's always
  open. The bar is solid `background`, up to the phone's edge behind the clock, with a `background-subtle` line at its lower end (none with the
  feed at its top); nothing shows through it, and the line moves with it (owner, 2026-12-31). Only with the bar away is there the blur, behind the clock. The bounce doesn't count, no card moves when the bar does, and with VoiceOver it stays. Inside a card: 8 from the media to the creator
  row, then 4 between rows (`gap-1`). Creator and action rows are 44 tall, the tap target.
- **Creator page header.** Centred. Two values: 20 between groups (avatar; name, bio and
  counts; actions; and down to the divider), 8 inside the name group. The name stands evenly (owner,
  2026-12-30): 22 from the photo's edge to the top of its capitals and 22 from their feet to the capitals under
  it, as seen (`HeaderName` in `lib/header-name.tsx`, your own Profile too).
- **A creator's page over a video** (owner, 2026-12-30). It comes in from the right over a video that doesn't move, under the finger or by itself in 350 ms,
  with the phone's own corners and `shadow-page` on its left edge while it moves; back off the same way, swiping right anywhere. The video waits while it's covered.
  With Reduce Motion it fades.
- **On video (recipe player).** The bottom stack is 12 between every block (`gap-3`): title,
  chapter line, creator row, chapter bar, actions. Inside the chapter line (chapter name over
  its text) 4 (`gap-1`). The rail (like, comments, save, share) sits beside the title and
  chapter line, bottom-aligned, 16 apart.

## Setup plan (when we start)
1. Brand basics: done (see Brand direction and Atoms).
2. Done: Expo app (SDK 58) with Uniwind; atoms defined as tokens in `src/global.css`.
3. Done: light and dark, with the Appearance setting saved on device.
4. Done (first pass, under review): a temporary atoms screen showing the atoms (type scale, colors, radii, spacing,
   shadows), and later each promoted component, for review on a phone.

### 13. Rules from the first design review (2026-12-12)
- **Sheets** are a real layer on the `surface` fill with its `surface-subtle` top border, in both
  themes, plus the overlay shadow in light. They follow the app theme even when opened over video.
- **Inputs** have one style: a bare row, label above (`label`, muted), no box, separated by
  full-width dividers. The search field on the Search screen is the only exception (a search bar).
- **Spacing after a heading** depends on its style, and is the same everywhere:
  display → next element 20 (gap-5); title → 12 (gap-3); heading and subheading → 6 (gap-1.5).
- **Video side rail**: bare 28 glyphs (no fill) in 44 targets, with a soft shadow that follows the
  glyph (Icon `shadow`). On (liked, saved) fills the glyph. 44 is the named rail size.
- **Chapter bar** on video: unplayed 45% of the text color, played 60%, the playing piece fills solid.
- **Cook mode is dark** in both themes, like every screen built around video (OnVideo).
- **Cook mode closes only with its ✕** (owner, 2026-12-24: "you should be locked in"): no drag, swipe or pinch takes you out of it.
- **Grid tiles** (a creator's page, your own recipes) are square and touch, edge to edge, with no line of the page between them (`useTiles`; owner,
  2026-12-30). The title is in the picture (`TileTitle`): `label`, two lines at most, 12 from the left, right and bottom (6 with three in a row), over a
  fade on the lower 56%. Paid or Free at the top left, 8 from both edges. The camera roll keeps its gaps of 2.
- **Hard-to-undo actions** (sign out, cancel subscription) keep the normal secondary look and ask first
  (`ask`, "iPhone's or salt's" below).
- **Tap targets** reach 44: small buttons (36) and icon buttons (36, glass 30) extend their hit area.
- **Following**: subscribing includes following, so a subscriber sees one "Subscribed" control.
  Subscribe appears only when a creator has at least one paid recipe.

## iPhone's or salt's

The owner's rule, 2026-12-23: **iPhone's parts move you around and interrupt you; salt's are the content.** Which one is it?
Ask what it does, not where it is: it's the same on a page, in a sheet and on video.

| Job | Use |
|---|---|
| Back, on a pushed page | iPhone's: the stack header's own |
| Close, or back where there's no header | iPhone's: `NativeIconButton`, round glass (`dark` on video). Same place and size everywhere, top left |
| Other buttons in a header | iPhone's: round glass, like close |
| ⋯ and any list of choices from a button or a long press | iPhone's: `Menu` |
| Tab bar, search field, sheets, keyboard, photo and share pickers, on/off switch, pop-up choice in a settings row | iPhone's, through `@/ui` where there's one |
| Picking a day or a time in place | salt's flat button and panel (`cook/panel.tsx`: it grows out of its button, 8 under it), with iPhone's own calendar or wheels in it |
| "Are you sure?" | iPhone's alert, by the rule below |
| The main thing to do, and the one beside it | salt's: `Button`, a pill, in iPhone's sheets too |
| Choosing between views (Week / Month) | salt's: `Segmented` |
| Acting on the content: like, comment, save, sound, full screen, play, + and −, ✓, ✕ in a field | salt's: `IconButton`, `RailAction` |
| Cards, rows, tiles, badges, fields, progress, loading | salt's |
| Telling you something happened, or didn't work | salt's: `toast` |

- **Icons:** Lucide in salt's parts, Apple's own symbols only inside iPhone's parts. Never both in one row.
- **A sheet** closes by its grabber or a tap outside: no ✕ in it. A `Button` at its end only when there's something to finish.
  In a sheet that changes something, removing it is a small `danger` button at the top right, on the title's line, never next to Save.
- **"Are you sure?" goes by what you'd lose.** Can it be put back? Do it at once, with Undo in a toast. Gone for good, about money, or hard to get back
  into? iPhone's alert: a question as its title, what goes in a line under it, the verb on the button (never OK), red only when something is lost.
  Never "tap again".
- **Not in the table?** iPhone's if it takes you somewhere or stops you, otherwise salt's. Add its row.

## Navigation is native

Pushed screens use the native stack header (`src/lib/native-header.ts`): the system back button
(chevron only) tinted in `text`, an Instrument Serif caps title, no hairline and nothing behind them: they float over the page (`Page`). Over full-screen
video the header is transparent with a cream back button. Search uses the native search field
in the header. Never draw a round back button. Sheets are native too (`Sheet` wraps `@expo/ui`'s
BottomSheet). The tab bar is the native one (`expo-router/native-tabs`): icon-only SF Symbols
(house, bookmark, person; filled when selected) in `text`, unselected in `text-subtle`.
