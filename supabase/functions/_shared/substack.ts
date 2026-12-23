// Substack paid-subscriber CSV import (creator tools, task 5). Plain TypeScript, so Jest tests it.

/** How long imported fans get a creator's paid recipes free, from the creator's first import. */
export const BRIDGE_DAYS = 90;

/** CSV text → rows of fields (quotes, doubled quotes, commas and line breaks inside quotes). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((f) => f.trim()));
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * The paying fans' emails in a Substack subscriber export, lowercased, each once. The email
 * column is the one named like "Email"; rows count as paying when a type or plan column says so
 * (paid, founding, monthly, yearly, annual), and never when it says free, comp or gift. A list with
 * no such column is taken as a paid-subscriber export: every row counts.
 */
export function paidEmails(csv: string): string[] {
  const [header, ...rows] = parseCsv(csv);
  if (!header) return [];
  const names = header.map((h) => h.trim().toLowerCase());
  const email = names.findIndex(
    (n) => n === 'email' || n === 'email address' || n.includes('email'),
  );
  if (email === -1) return [];
  const type = names.findIndex(
    (n) => /(subscription|type|plan|tier|status)/.test(n) && !n.includes('email'),
  );
  const out = new Set<string>();
  for (const r of rows) {
    const address = (r[email] ?? '').trim().toLowerCase();
    if (!EMAIL.test(address)) continue;
    if (type !== -1) {
      const kind = (r[type] ?? '').trim().toLowerCase();
      if (/(free|comp|gift)/.test(kind) || !/(paid|founding|month|year|annual)/.test(kind))
        continue;
    }
    out.add(address);
  }
  return [...out];
}

/** What an upload changes: who is new, and who is missing (they lose access at once). */
export function planImport(existing: string[], incoming: string[]) {
  const now = new Set(incoming);
  const before = new Set(existing);
  return {
    added: incoming.filter((e) => !before.has(e)),
    removed: existing.filter((e) => !now.has(e)),
  };
}

/** The bridge's end: BRIDGE_DAYS after the first import (re-uploads keep it). */
export const bridgeEnd = (firstImport: Date) =>
  new Date(firstImport.getTime() + BRIDGE_DAYS * 24 * 60 * 60 * 1000);
