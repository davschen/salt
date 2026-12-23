// Salt's rules for turning a video or a pasted recipe into steps, in plain English. This is the one
// place they're written: every question to the AI model is built from it (split-stream.ts,
// read-recipe.ts), and the model is sent the words as they stand here. Change the words between
// the backticks, then score it (docs/split-video-results.md) before it ships.
// The owner agrees every rule. Suggest one with an example from a real video, don't just add it.

/** What a step is. */
export const STEP = `A step is one stage of the cooking that the viewer does, usually several shots long: "make the marinade", "coat the chicken", "fry". A new step starts when the work moves on to a different stage: another part of the dish (the sauce, the filling, the topping), from preparing to cooking, from one way of cooking to another, from cooking to serving.`;

/** What isn't a new step, but part of the one before. */
export const SAME_STEP = `- the next thing going into the same bowl or pan, and mixing, beating or stirring what's in it
- fetching, measuring, greasing or heating something only to use it right away
- cutting up one thing in several ways, or the same work from another angle
- covering, waiting, draining, cooling or unwrapping what was just cooked`;
export const SERVING = `topping, slicing, showing, eating or giving thanks for the finished dish, once it's being served`;

/** Where a step starts, and where the intro ends. */
export const START = `- At the first moment that shows its work, including fetching or setting down what it needs. If a hard cut starts that shot, use the cut's exact time.
- Go by the pictures: cooks often talk a little before or after they do a thing. The start is nearly always the first picture of a new shot.
- Anything before the cooking starts is the intro and no step: a title, the finished dish, a quick preview of what's coming, showing the ingredients, talking. With no intro, the first step starts at 0.

If someone speaks, the intro ends where they start instructing: the first sentence that tells the viewer to do the first thing, as part of doing it. Before that is the intro, even when the pictures already show cooking: saying hello, what the dish is, why they love it, how others make it, what's coming up ("today we're making", "I'm going to show you", "you'll need"), listing ingredients.`;

/** The words of a step: when nobody speaks, and when the cook does. */
export const WORDS_SEEN = `what to do, as a cook would write it for others: an instruction under 100 characters, in English unless the video's own words are in another language. Only what you can see; no times or temperatures unless they're written on screen.`;
export const WORDS_SAID = `what to do, as the cook says it, tidied into an instruction under 100 characters, in the language they speak, with the times, temperatures and signs of doneness they give. Where they say nothing about it, what you see. Never add what's neither said nor shown.`;

/** What goes in, and how much. */
export const INGREDIENTS = `everything to eat that goes in during that step (no string, foil or tools), each on the step where it first goes in, by its plain name ("soy sauce", "minced garlic"), the cook's own name for it if they say one. Take your best guess when it isn't certain. "qty" and "unit" are the amount said or written on screen, with "guess": false. If there is none, estimate it with "guess": true, from how much you see and what this dish usually takes for about 4 people: a round, everyday amount in tsp, tbsp, cup, g, ml or clove, or "" for things you count. Null and "" only for what nobody measures (salt and pepper to taste, water for boiling, oil for deep-frying, a garnish).`;

/** How many steps, looked at once more: what's a new stage and what isn't. */
export const NEW_STAGE = `another part of the dish (the sauce, the filling, the topping), or from preparing to cooking, or from one way of cooking to another, or from cooking to serving.`;
export const SERVING_AGAIN = `serving, topping, slicing or showing the finished dish, after the first of those`;

/** A pasted recipe: its steps, and what goes in at each. */
export const PASTED_STEPS = `- Only steps the text describes. No method in the text means no step lines at all: put every ingredient in leftover.
- Never add a step, an amount, a time or a temperature that isn't in the text. Never fill gaps from what you know about the dish.
- One stage of the cooking per step, in order, as an instruction. Under 120 characters each: split a longer one, unless it's really one thing.
- Keep every time, temperature and sign that it's done ("until golden"), exactly as given.
- Preheating the oven, lining a tray, gathering things: there's nothing to film, so never a step of its own. Put it at the start of the next step ("Preheat the oven to 200C. Bake the tray 20 min."), even if that makes it longer than 120 characters.
- Keep the cook's words and tips; fix spelling and grammar. Drop hashtags, emoji, @names, links and "follow for more".`;
export const PASTED_INGREDIENTS = `- Each goes on the step that first uses it, once. If the text has a list and a method, amounts come from the list. When a step uses only part of it ("half the butter", "2 tbsp of the oil"), still give the whole amount from the list, and don't list it again later.`;
