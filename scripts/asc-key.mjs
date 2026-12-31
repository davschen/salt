// Writes the App Store Connect key (ASC_KEY_P8) to a file. Pasted on a phone it can lose its line breaks, or its first
// and last line: both come back here. Says only whether it's a key, never what's in it.
// Usage: node scripts/asc-key.mjs <file>
import { createPrivateKey } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function wholeKey(pasted) {
  const body = pasted
    .replace(/\\n/g, '\n')
    .replace(/[-–—]+\s*(BEGIN|END)\s+PRIVATE\s+KEY\s*[-–—]+/gi, '')
    .replace(/[^A-Za-z0-9+/=]/g, '');
  const pem = `-----BEGIN PRIVATE KEY-----\n${body.match(/.{1,64}/g)?.join('\n') ?? ''}\n-----END PRIVATE KEY-----\n`;
  createPrivateKey(pem); // Throws if it isn't one.
  return pem;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    writeFileSync(process.argv[2], wholeKey(process.env.ASC_KEY_P8 ?? ''), { mode: 0o600 });
  } catch {
    console.error('ASC_KEY_P8 is not a whole key. Paste all the text of the .p8 file again.');
    process.exit(1);
  }
}
