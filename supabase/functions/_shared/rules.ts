// Salt's rules for turning a video or a pasted recipe into steps, in plain English. This is the one
// place they're written: every question to the AI model is built from it (split-stream.ts,
// read-recipe.ts), and the model is sent the words as they stand here. Change the words between
// the backticks, then score it (docs/split-video-results.md) before it ships.
// The owner agrees every rule. Suggest one with an example from a real video, don't just add it.

/** Writing down what a video shows. */
export const SEEING = `You write down what a cooking video shows, for someone who can't see it.
- A new line only when the words on screen change, or something different is being done.
- Copy every word on screen exactly, amounts, times and temperatures above all. Leave out logos, watermarks and account names.
- Name foods as precisely as the picture allows, going by the whole dish, and say "unclear" rather than guess. Count what can be counted, and say about how much goes in.`;

/** What a step is. */
export const STEP = `A step is one stage of the cooking that the viewer does, usually several shots long: "make the marinade", "coat the chicken", "fry". A new step starts when the work moves on to a different stage: another part of the dish (the sauce, the filling, the topping), from preparing to cooking, from one way of cooking to another, from cooking to serving.`;

/** What isn't a new step, but part of the one before. */
export const SAME_STEP = `- the next thing going into the same bowl or pan, and mixing, beating or stirring what's in it
- fetching, measuring, greasing or heating something only to use it right away
- cutting up one thing in several ways, or the same work from another angle
- covering, waiting, draining, cooling or unwrapping what was just cooked`;
export const SERVING = `topping, slicing, showing, eating or giving thanks for the finished dish, once it's being served`;

/** Where a step starts by the pictures, and where the intro ends. */
export const START = `- At the first moment that shows its work, including fetching or setting down what it needs. If a hard cut starts that shot, use the cut's exact time.
- The start is nearly always the first picture of a new shot.
- Anything before the cooking starts is the intro and no step: a title, the finished dish, a quick preview of what's coming, showing the ingredients, talking. With no intro, the first step starts at 0.`;

/** When somebody speaks. */
export const SPEECH = `When the cook tells the viewer how to make this dish, their words come first: they decide what each step is, what goes in, how much, and where it starts. The pictures confirm it's happening, and decide everything the cook doesn't say ("stir until thick", "stack it").
- Talking isn't always instructing. A greeting, a story, praise for the dish, general tips, or how other people make it is no instruction for this dish: go by the pictures meanwhile.
- If the voiceover is nonsense, or about something else, treat the video as silent.
- If the words don't match what's on screen, go by the pictures and set "sure" to false.
- Step 1 starts where the first instruction starts, and everything before it is the intro, even when the pictures already show cooking. This beats every other sign. "Hey guys, today I'm making smash burgers. Start by toasting your buns": step 1 starts at "Start by". "Preheat your oven" is an instruction. "You'll need two eggs" is not: listing ingredients or tools is the intro, and so are "today we're making" and "I'm going to show you".
- Every later step starts with the sentence that gives its instruction, if that begins just before its shot, so a loop never opens in the middle of one. If they do it first and talk after, it starts at its shot.`;

/** What's written on screen. */
export const ON_SCREEN = `Words on screen are the creator's own. When no voice tells how to make the dish, they come first as a voice would: they decide the steps, what goes in, how much, how long and how hot. What's seen fills in the rest.`;

/** How long a step lasts. */
export const HOW_LONG = `Go by what the cook does, not by how long it's on screen: in a fast video a whole stage can take two seconds, and in a slow one a minute.`;

/** When there's a pasted recipe. */
export const PASTED = `The creator's own recipe comes first of all: its words, its amounts and its order win over what's said, written on screen or seen. It doesn't decide how many steps there are.
- When its method is short, or leaves something out that the video shows, fill that in from the video.
- Where the video clearly shows two stages in one of its steps, make two. Where two of its steps are one stage, keep them apart only if the video shows both.
- A stage of it that the video doesn't show goes into the words of the step before.`;

/** The words of a step: when nobody speaks, and when the cook does. */
export const WORDS_SEEN = `what to do, as a cook would write it for others: an instruction under 100 characters, in English unless the video's own words are in another language. Only what's written on screen, with its times and temperatures, and what you can see.`;
export const WORDS_SAID = `what to do, as the cook says it, tidied into an instruction under 100 characters, in the language they speak, with the times, temperatures and signs of doneness they give. Where they say nothing about it, what you see. Never add what's neither said nor shown.`;

export const WORDS_PASTED = `what to do, in the words of the creator's recipe where it covers this, tidied into an instruction under 120 characters, with the times, temperatures and signs of doneness it gives. Where it says nothing about it, what's said, written on screen or seen.`;

/** What goes in, and how much. */
export const TODAY = `everything to eat that goes in during that step (no string, foil or tools), each on the step where it first goes in, by its plain name ("soy sauce", "minced garlic"), the cook's own name for it if they say one. Take your best guess when it isn't certain. "qty" and "unit" are the amount the cook says or, if they don't, the amount written on screen, with "guess": false. If there is neither, estimate it with "guess": true: by how much you see go in, next to the pan, the bowl or a hand; and if the pictures don't show that, by what's usual for the amount of food you see. A round, everyday amount in tsp, tbsp, cup, g, ml, clove or pinch, or "" for things you count. Every ingredient gets an amount: salt is "1 pinch", a garnish "1 tbsp". Null and "" only for water for boiling and oil for deep-frying.`;

/** What goes in, and how much. */
export const INGREDIENTS = `everything to eat that goes in during that step (no string, foil or tools), each on the step where it first goes in, by its plain name ("soy sauce", "minced garlic"), the cook's own name for it if they say one. Take your best guess when it isn't certain. "qty" and "unit" are the amount the cook says or, if they don't, the amount written on screen, with "guess": false. If there is neither, estimate it with "guess": true, as below. A round, everyday amount in tsp, tbsp, cup, g, ml, clove or pinch, or "" for things you count. Every ingredient gets an amount, salt and garnishes too. Null and "" only for water for boiling and oil for deep-frying.`;

/** How much there is of everything (agreed word for word with the owner, 2026-12-25). */
export const HOW_MUCH = `First decide how much food this is: the dish or pan, how big it is next to a hand, how full, and how many people it feeds. Take one portion from a shot of the finished dish, at the start or the end of the video. Then count how many of those all the food makes. A pan often shows only one batch: count everything that gets made, not just what's in the pan. A number the cook says or writes wins. Then give every amount for that many people. What you see go in comes first. For the rest, use what a good cook knows about this dish and what would fit in it. Never give the bottle, jar or packet something comes out of. Give how much goes in.`;

/** What a good cook knows. In our own words, from: */
export const YARDSTICKS = [
  // America's Test Kitchen, recipes 1236 and 2098
  'A gratin takes about 1 cup of cream or milk per pound of potatoes: 2 lb feeds 4 to 6, 4 lb fills a 3-quart dish and feeds 8 to 10.',
  // Simply Recipes, casserole conversion guide
  'An 8-inch square dish holds 2 quarts, a 9 by 13 holds 3.',
  // Love Food Hate Waste, portion guide
  'Per person: 100 g of dry pasta, or 1/3 cup of raw rice.',
  // America's Test Kitchen, article 162
  'A roast: 1 tsp of kosher salt per pound.',
];

/** The same food at a later step (the owner, 2026-12-23): once on the list, unless there's more of it. */
export const AGAIN = `Something listed at an earlier step comes back in two ways. Does the cook use what's already prepped or cooked, or get more of it out?
- The same food: chopped shallot going into the pan, seared steak being sliced, herbs used partly in the sauce and partly on top. It's listed once, at the first step it's in, with the whole amount.
- More of it: butter in the pan, then more butter in the sauce, or another pinch of salt. Listed again, with only what's added.
- If you can't tell, it's the same food. The same amount both times nearly always means the same food.
- What was made earlier ("the sauce", "the dough", "the marinated chicken") is the same food too, not an ingredient.`;

/** A pasted recipe: its steps, and what goes in at each. */
export const PASTED_STEPS = `- Only steps the text describes. No method in the text means no step lines at all: put every ingredient in leftover.
- Never add a step, an amount, a time or a temperature that isn't in the text. Never fill gaps from what you know about the dish.
- One stage of the cooking per step, in order, as an instruction. Under 120 characters each: split a longer one, unless it's really one thing.
- Keep every time, temperature and sign that it's done ("until golden"), exactly as given.
- Preheating the oven, lining a tray, gathering things: there's nothing to film, so never a step of its own. Put it at the start of the next step ("Preheat the oven to 200C. Bake the tray 20 min."), even if that makes it longer than 120 characters.
- Keep the cook's words and tips; fix spelling and grammar. Drop hashtags, emoji, @names, links and "follow for more".`;
export const PASTED_INGREDIENTS = `- Each goes on the step that first uses it, once. If the text has a list and a method, amounts come from the list. When a step uses only part of it ("half the butter", "2 tbsp of the oil"), still give the whole amount from the list, and don't list it again later.`;
