/// <reference types="jest" />
/// <reference types="node" />

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

type Rgba = { r: number; g: number; b: number; a: number };

const CSS = readFileSync(join(__dirname, '..', 'src', 'ui', 'tokens.css'), 'utf8');

/** Contents of the first `{ ... }` block after a marker such as `@variant light`. */
function bracedBlock(source: string, marker: string): string {
  const start = source.indexOf(marker);
  if (start === -1) throw new Error(`tokens.css is missing ${marker}`);
  const open = source.indexOf('{', start);
  let depth = 0;
  for (let index = open; index < source.length; index += 1) {
    if (source[index] === '{') depth += 1;
    else if (source[index] === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(open + 1, index);
    }
  }
  throw new Error(`tokens.css has an unclosed ${marker}`);
}

function colorDeclarations(source: string): Record<string, string> {
  const values: Record<string, string> = {};
  for (const match of source.matchAll(/--color-([\w-]+)\s*:\s*([^;]+);/g)) {
    values[match[1]] = match[2].trim();
  }
  return values;
}

const shared = colorDeclarations(CSS);
const themes = {
  light: { ...shared, ...colorDeclarations(bracedBlock(CSS, '@variant light')) },
  dark: { ...shared, ...colorDeclarations(bracedBlock(CSS, '@variant dark')) },
} as const;
type ThemeName = keyof typeof themes;

function hexByte(hex: string, start: number): number {
  return parseInt(hex.slice(start, start + 2), 16);
}

function parseColor(value: string): Rgba {
  const text = value.trim();

  if (text.startsWith('#')) {
    const hex = text.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      const [r, g, b, a] = hex.split('').map((part) => parseInt(part + part, 16));
      return { r, g, b, a: a === undefined ? 1 : a / 255 };
    }
    if (hex.length === 6 || hex.length === 8) {
      return {
        r: hexByte(hex, 0),
        g: hexByte(hex, 2),
        b: hexByte(hex, 4),
        a: hex.length === 8 ? hexByte(hex, 6) / 255 : 1,
      };
    }
  }

  const rgba = text.match(
    /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/,
  );
  if (rgba) {
    return {
      r: Number(rgba[1]),
      g: Number(rgba[2]),
      b: Number(rgba[3]),
      a: rgba[4] === undefined ? 1 : Number(rgba[4]),
    };
  }

  throw new Error(`cannot parse color "${value}"`);
}

function token(theme: ThemeName, name: string): Rgba {
  const value = themes[theme][name];
  if (!value) throw new Error(`tokens.css is missing color ${name} in ${theme}`);
  return parseColor(value);
}

function composite(foreground: Rgba, background: Rgba): Rgba {
  const alpha = foreground.a + background.a * (1 - foreground.a);
  if (alpha === 0) return { r: 0, g: 0, b: 0, a: 0 };
  return {
    r: (foreground.r * foreground.a + background.r * background.a * (1 - foreground.a)) / alpha,
    g: (foreground.g * foreground.a + background.g * background.a * (1 - foreground.a)) / alpha,
    b: (foreground.b * foreground.a + background.b * background.a * (1 - foreground.a)) / alpha,
    a: alpha,
  };
}

function channel(value: number): number {
  const scaled = value / 255;
  return scaled <= 0.03928 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
}

function luminance(color: Rgba): number {
  return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
}

function contrast(foreground: Rgba, background: Rgba): number {
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const WHITE = parseColor('#ffffff');
const SAMPLE_DARK = parseColor('#3B2416');

describe('Contrast (WCAG 2.1)', () => {
  const textPairs = ['text', 'text-muted'].flatMap((foreground) =>
    ['background', 'surface', 'secondary'].map((background) => [foreground, background]),
  );

  describe.each(['light', 'dark'] as const)('%s theme', (theme) => {
    it.each(textPairs)('%s on %s is at least 4.5:1', (foreground, background) => {
      expect(contrast(token(theme, foreground), token(theme, background))).toBeGreaterThanOrEqual(
        4.5,
      );
    });

    it('on-action on action is at least 4.5:1', () => {
      expect(contrast(token(theme, 'on-action'), token(theme, 'action'))).toBeGreaterThanOrEqual(
        4.5,
      );
    });

    // The subscriber look (meal calendar, 2026-12-20): gold labels on pages and on the gold tint.
    it.each(['background', 'surface', 'subscriber-fill'])(
      'subscriber on %s is at least 4.5:1',
      (background) => {
        expect(
          contrast(token(theme, 'subscriber'), token(theme, background)),
        ).toBeGreaterThanOrEqual(4.5);
      },
    );

    it('on-secondary on secondary is at least 4.5:1', () => {
      expect(
        contrast(token(theme, 'on-secondary'), token(theme, 'secondary')),
      ).toBeGreaterThanOrEqual(4.5);
    });
  });

  it('on-glass on glass over white is at least 4.5:1', () => {
    const background = composite(token('light', 'glass'), WHITE);
    expect(contrast(token('light', 'on-glass'), background)).toBeGreaterThanOrEqual(4.5);
  });

  it('on-glass on glass over #3B2416 is at least 4.5:1', () => {
    const background = composite(token('light', 'glass'), SAMPLE_DARK);
    expect(contrast(token('light', 'on-glass'), background)).toBeGreaterThanOrEqual(4.5);
  });

  // Owner kept the current text-subtle on 2026-12-12 (4.1:1; disabled labels are exempt from
  // WCAG). This passes as long as that is still true, and flags when the token changes.
  it.failing('text-subtle on secondary is at least 4.5:1 in the light theme', () => {
    expect(
      contrast(token('light', 'text-subtle'), token('light', 'secondary')),
    ).toBeGreaterThanOrEqual(4.5);
  });

  // glass-dark raised to 66% on 2026-12-12.
  it('on-glass-dark on glass-dark over white is at least 4.5:1', () => {
    const background = composite(token('dark', 'glass-dark'), WHITE);
    expect(contrast(token('dark', 'on-glass-dark'), background)).toBeGreaterThanOrEqual(4.5);
  });
});
