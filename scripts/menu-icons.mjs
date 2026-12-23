// Renders the lucide ⋯ for the native (iOS) menu trigger as a PNG: SwiftUI can't draw our SVG
// icons, but take template images that they tint themselves. 28pt at @3x, stroke 1.5 on the
// 24 grid, like `Icon`. (Menu items use SF Symbols: iOS sizes those to the text.) Usage: node scripts/menu-icons.mjs ellipsis (needs rsvg-convert).
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

for (const name of process.argv.slice(2)) {
  const src = readFileSync(`node_modules/lucide-react-native/dist/esm/icons/${name}.mjs`, 'utf8');
  const node = eval(`(${src.match(/node: (\[[\s\S]*?\n {2}\])/)[1]})`);
  const parts = node
    .map(
      ([tag, attrs]) =>
        `<${tag} ${Object.entries(attrs)
          .filter(([k]) => k !== 'key')
          .map(([k, v]) => `${k}="${v}"`)
          .join(' ')}/>`,
    )
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${parts}</svg>`;
  writeFileSync(`/tmp/${name}.svg`, svg);
  execFileSync('rsvg-convert', [
    '-w',
    '84',
    '-h',
    '84',
    '-o',
    `assets/menu/${name}.png`,
    `/tmp/${name}.svg`,
  ]);
  console.log('assets/menu/' + name + '.png');
}
