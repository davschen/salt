/// <reference types="jest" />
/// <reference types="node" />

import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = join(__dirname, '..');
const SRC = join(ROOT, 'src');
const ICON_SIZES = [16, 20, 24, 28];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(entry.name) ? [path] : [];
  });
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Numbers an icon-size expression can take, or 'typed' when it is declared as IconSize. */
function resolveIconSizes(expression: string, source: string): number[] | 'typed' | null {
  const trimmed = expression.trim();
  const literals = [...trimmed.matchAll(/\b(\d+)\b/g)].map((match) => Number(match[1]));
  if (literals.length > 0) return literals;

  const name = trimmed.split('.').pop()?.trim() ?? '';
  if (!name) return null;

  const declaredAsType = new RegExp(`\\b${escapeRegExp(name)}\\??\\s*:\\s*IconSize\\b`);
  if (declaredAsType.test(source)) return 'typed';

  const assigned = [
    ...source.matchAll(new RegExp(`\\b${escapeRegExp(name)}\\s*[:=]\\s*(\\d+)\\b`, 'g')),
  ].map((match) => Number(match[1]));
  return assigned.length > 0 ? assigned : null;
}

describe('Design rules', () => {
  it('draws every icon at 16, 20, 24 or 28', () => {
    const problems: string[] = [];

    for (const file of sourceFiles(SRC)) {
      const source = readFileSync(file, 'utf8');
      const patterns = [/<Icon\b[^>]*?\bsize=\{([^}]*)\}/g, /\biconSize=\{([^}]*)\}/g];

      for (const pattern of patterns) {
        for (const match of source.matchAll(pattern)) {
          // The owner's one smaller icon, by a step's seconds (2026-12-23).
          if (match[0] === '<Icon icon={Clock} size={12}') continue;
          const sizes = resolveIconSizes(match[1], source);
          if (sizes === 'typed') continue;
          if (!sizes || sizes.some((size) => !ICON_SIZES.includes(size))) {
            problems.push(`${relative(ROOT, file)}: ${match[0].trim()}`);
          }
        }
      }
    }

    expect(problems).toEqual([]);
  });

  it('never fades a disabled control with opacity', () => {
    const problems: string[] = [];

    for (const file of sourceFiles(SRC)) {
      const lines = readFileSync(file, 'utf8').split(/\r?\n/);
      lines.forEach((line, index) => {
        if (!/\bdisabled\b/.test(line)) return;
        const nearby = lines.slice(Math.max(0, index - 2), index + 3).join('\n');
        if (/opacity-|opacity\s*:/.test(nearby)) {
          problems.push(`${relative(ROOT, file)}:${index + 1}`);
        }
      });
    }

    expect(problems).toEqual([]);
  });

  // glass.tsx is internal: Badge and IconButton use it; nothing outside the library should.
  // The *-types files are shared by a primitive and its iOS version, which index.ts reaches through it.
  const INTERNAL = [
    'glass',
    'hold-menu-types',
    'menu-list',
    'menu-types',
    'native-icon-button-types',
    'sheet-body',
    'sheet-gone',
    'sheet-grabber',
    'segmented-types',
    'segmented-pills',
    'top-blur-stops',
  ];
  it('exports every primitive from src/ui/index.ts', () => {
    const primitives = join(SRC, 'ui', 'primitives');
    const index = readFileSync(join(SRC, 'ui', 'index.ts'), 'utf8');
    const missing = readdirSync(primitives, { withFileTypes: true })
      .filter((entry) => entry.isFile())
      .filter((entry) => /\.(ts|tsx)$/.test(entry.name) && !/\.test\./.test(entry.name))
      .map((entry) => entry.name.replace(/\.(ts|tsx)$/, ''))
      // Platform versions (menu.ios) are picked by the bundler from the plain name.
      .filter((name) => !/\.(ios|android|web|native)$/.test(name))
      .filter((name) => !INTERNAL.includes(name))
      .filter(
        (name) =>
          !index.includes(`'./primitives/${name}'`) && !index.includes(`"./primitives/${name}"`),
      );

    expect(missing).toEqual([]);
  });

  it('keeps route files to a single re-export, except layouts', () => {
    const problems: string[] = [];

    for (const file of sourceFiles(join(SRC, 'app'))) {
      if (file.endsWith('_layout.tsx')) continue;
      const lines = readFileSync(file, 'utf8')
        .trim()
        .split(/\r?\n/)
        .filter((line) => line.trim().length > 0);
      const reExport = /^export\s+\{[^}]*\}\s+from\s+['"][^'"]+['"];?$/;
      if (lines.length !== 1 || !reExport.test(lines[0].trim())) {
        problems.push(`${relative(ROOT, file)}: ${lines.join(' | ')}`);
      }
    }

    expect(problems).toEqual([]);
  });

  it('never imports one feature from another', () => {
    const problems: string[] = [];

    for (const file of sourceFiles(join(SRC, 'features'))) {
      const source = readFileSync(file, 'utf8');
      const imports = [...source.matchAll(/['"]@\/features\/[^'"]+['"]/g)];
      if (imports.length > 0) {
        problems.push(`${relative(ROOT, file)}: ${imports[0][0]}`);
      }
    }

    expect(problems).toEqual([]);
  });
});
