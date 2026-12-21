import { loadSubscribers, subscribersCsv, type SubscriberSource } from './subscribers';

describe('subscribersCsv', () => {
  it('writes a header row and one line per subscriber', () => {
    expect(
      subscribersCsv([
        {
          name: 'Ann',
          email: 'ann@example.com',
          plan: 'month',
          startedAt: '2026-12-01T10:00:00Z',
          source: 'salt',
        },
        {
          name: 'Bo',
          email: 'bo@example.com',
          plan: 'year',
          startedAt: '2026-11-02T10:00:00Z',
          source: 'salt',
        },
      ]),
    ).toBe(
      'Name,Email,Plan,Started,Source\r\nAnn,ann@example.com,Monthly,2026-12-01,Salt\r\nBo,bo@example.com,Yearly,2026-11-02,Salt\r\n',
    );
  });

  it('quotes commas and quotes, and defuses formulas', () => {
    const csv = subscribersCsv([
      {
        name: 'Lee, "Chef"',
        email: 'l@example.com',
        plan: 'month',
        startedAt: '2026-12-01',
        source: 'salt',
      },
      {
        name: '=HYPERLINK("x")',
        email: 'x@example.com',
        plan: 'month',
        startedAt: '2026-12-01',
        source: 'salt',
      },
    ]);
    expect(csv).toContain('"Lee, ""Chef"""');
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
  });

  it('is just the header with no subscribers', () => {
    expect(subscribersCsv([])).toBe('Name,Email,Plan,Started,Source\r\n');
  });
});

describe('loadSubscribers', () => {
  // Two creators' subscriptions; the fake answers only for the creator it's asked about.
  const table = [
    { creator: 'maria', fan_id: 'ann', plan: 'month', started_at: '2026-12-01', name: 'Ann' },
    { creator: 'theo', fan_id: 'bo', plan: 'year', started_at: '2026-11-01', name: 'Bo' },
  ];
  const asked: string[] = [];
  const source: SubscriberSource = {
    subscriptionsOf: async (creatorId) => {
      asked.push(creatorId);
      return table.filter((r) => r.creator === creatorId);
    },
    emailOf: async (id) => `${id}@example.com`,
  };

  it("returns the caller's own subscribers with their emails", async () => {
    expect(await loadSubscribers('maria', source)).toEqual([
      {
        name: 'Ann',
        email: 'ann@example.com',
        plan: 'month',
        startedAt: '2026-12-01',
        source: 'salt',
      },
    ]);
  });

  it("never reads another creator's list", async () => {
    asked.length = 0;
    const rows = await loadSubscribers('maria', source);
    expect(asked).toEqual(['maria']);
    expect(rows.map((r) => r.email)).not.toContain('bo@example.com');
  });
});
