import { askAI } from '../../supabase/functions/_shared/ai.ts';
import { readTimings } from '../../supabase/functions/_shared/timing.ts';
const recipes: Record<string, string[]> = {
  buns: ['', 'Whisk milk and flour to a paste.', 'Knead the dough for 8 minutes.', 'Cover and let rise 1-2 hours.', 'Shape into 12 balls, cover and let rise again for 30 minutes.', 'Brush with egg wash and bake 25-30 minutes at 180C.', 'Brush with butter.'],
  pizza: ['Mix flour, water and salt.', 'Stretch and fold every 30 minutes, 4 times.', 'Leave in the fridge for 24 hours.', 'Ball it 3 hours before baking it.', 'Top and bake for 7 minutes.'],
  duck: ['Clean the duck and trim the wings.', 'Stir honey and vinegar into a glaze.', 'Hang it up and brush the glaze on.', 'Rub spices inside and chill on a rack overnight.', 'Roast on low until the fat runs.', 'Prepare the toppings: cut cucumber into sticks.', 'Turn up the heat to crisp the skin.', 'Slice the meat.', 'Put meat and sauce on a pancake and eat.'],
  chicken: ['Mix soy, garlic and sugar and leave the chicken in it for 2 hours.', 'Coat in flour and set on a rack for 15 minutes.', 'Fry for 6 minutes, drain, and leave to stand for 5 minutes.', 'Grill the skewers, turning every 3 minutes, 4 times.', 'Soak the noodles in hot water for 10 minutes.'],
};
for (const [title, texts] of Object.entries(recipes)) {
  const r = await readTimings({ title, chapters: texts.map((text, i) => ({ start: i * 5, text })), recipe: '', said: '', seen: '' }, askAI);
  r.timing.forEach((t, i) => console.log(title, i, t ? `${t.verb} | does ${t.does} | ${t.rounds.map((x) => x.overnight ? 'night' : x.wait / 60).join(',')} | about ${t.about ?? '-'}` : '-', '|', texts[i]));
  if (r.wrong.length) console.log('WRONG', r.wrong.join());
}
