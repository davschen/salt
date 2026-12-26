import { reminderDue, renewalConsent, renewalEmail, type Renewing } from './renewals';

const now = Date.parse('2027-06-01T08:00:00Z');
const days = (n: number) => new Date(now + n * 86_400_000).toISOString();
const yearly: Renewing = {
  plan: 'year',
  sample: false,
  started_at: days(-330),
  current_period_end: days(35),
  cancel_at_period_end: false,
  reminded_at: null,
};
const monthly: Renewing = { ...yearly, plan: 'month', current_period_end: days(10) };

describe('reminderDue', () => {
  it('writes to yearly subscribers 15 to 45 days before it renews, once each time', () => {
    const at = (n: number) => reminderDue({ ...yearly, current_period_end: days(n) }, now);
    expect([46, 41, 40, 16, 15, 3, -1].map(at)).toEqual([
      ...[false, false, true, true, false, false, false],
    ]);
    expect(reminderDue({ ...yearly, reminded_at: days(-3) }, now)).toBe(false);
    expect(reminderDue({ ...yearly, reminded_at: days(-365) }, now)).toBe(true);
  });

  it('writes to monthly subscribers once a year', () => {
    expect(reminderDue({ ...monthly, started_at: days(-349) }, now)).toBe(false);
    expect(reminderDue({ ...monthly, started_at: days(-351) }, now)).toBe(true);
    const reminded = { ...monthly, started_at: days(-700) };
    expect(reminderDue({ ...reminded, reminded_at: days(-300) }, now)).toBe(false);
    expect(reminderDue({ ...reminded, reminded_at: days(-351) }, now)).toBe(true);
  });

  it('leaves out samples and subscriptions that are already ending', () => {
    expect(reminderDue({ ...yearly, sample: true }, now)).toBe(false);
    expect(reminderDue({ ...yearly, cancel_at_period_end: true }, now)).toBe(false);
  });
});

it('says which creator, the price and how often, when it renews, how to cancel and who to ask', () => {
  const mail = renewalEmail({
    creator: 'Maria <b>& co',
    plan: 'year',
    cents: 4050,
    renews: '2027-07-06T03:00:00Z',
    cancel: 'https://x/back?to=salt',
    contact: 'help@example.com',
  });
  expect(mail.subject).toBe('Your subscription to Maria <b>& co renews on July 6, 2027');
  expect(mail.html).not.toContain('<b>');
  for (const said of [
    ...['Maria <b>& co', '$40.50 every year', 'July 6, 2027', 'until you cancel'],
    ...['tap Cancel subscription', 'https://x/back?to=salt', 'help@example.com'],
  ])
    expect(mail.text).toContain(said);
});

it('asks for a yes to renewing, with the price, how often and a free trial', () => {
  expect(renewalConsent('month', 500, 0)).toBe(
    'I agree that this renews by itself: $5 every month, until I cancel. I can cancel any time in Salt.',
  );
  expect(renewalConsent('year', 4050, 7)).toContain('free for 7 days, then $40.50 every year');
});
