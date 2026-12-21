// The creator's subscriber list as rows and as CSV; plain TypeScript, so Jest tests it too.

export type SubscriberRow = {
  name: string;
  email: string;
  plan: 'month' | 'year';
  startedAt: string;
  /** Where they subscribed: salt today; imported lists (Substack) later. */
  source: 'salt' | 'substack';
};

/** A CSV field, quoted when it holds a comma, quote or line break; formulas are defused. */
function field(value: string): string {
  // A leading = + - @ makes spreadsheets run the cell as a formula: prefix a quote mark.
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** The list as CSV with a header row; one line per subscriber, CRLF line ends (RFC 4180). */
export function subscribersCsv(rows: SubscriberRow[]): string {
  const lines = [
    ['Name', 'Email', 'Plan', 'Started', 'Source'],
    ...rows.map((r) => [
      r.name,
      r.email,
      r.plan === 'year' ? 'Yearly' : 'Monthly',
      r.startedAt.slice(0, 10),
      r.source === 'substack' ? 'Substack' : 'Salt',
    ]),
  ];
  return `${lines.map((l) => l.map(field).join(',')).join('\r\n')}\r\n`;
}

/** What `loadSubscribers` needs: the subscriptions query and an email lookup (admin client). */
export type SubscriberSource = {
  subscriptionsOf: (
    creatorId: string,
  ) => Promise<{ fan_id: string; plan: string; started_at: string; name: string | null }[]>;
  emailOf: (userId: string) => Promise<string | null>;
};

/**
 * The caller's own active subscribers, newest first. The creator is always the signed-in caller:
 * nothing in the request can point it at someone else's list.
 */
export async function loadSubscribers(callerId: string, from: SubscriberSource) {
  const subs = await from.subscriptionsOf(callerId);
  const rows: SubscriberRow[] = [];
  for (const s of subs) {
    rows.push({
      name: s.name ?? '',
      email: (await from.emailOf(s.fan_id)) ?? '',
      plan: s.plan === 'year' ? 'year' : 'month',
      startedAt: s.started_at,
      source: 'salt',
    });
  }
  return rows;
}
