import { reminderDue, renewalConsent, renewalEmail, type Renewing } from './renewals';

const now = Date.parse('2027-06-01T08:00:00Z');
const days = (n: number) => new Date(now + n * 86_400_000).toISOString();
const monthly: Renewing = {
  sample: false,
  started_at: days(-351),
  cancel_at_period_end: false,
  reminded_at: null,
};

describe('reminderDue', () => {
  it('writes to monthly subscribers once a year', () => {
    expect(reminderDue({ ...monthly, started_at: days(-349) }, now)).toBe(false);
    expect(reminderDue({ ...monthly, started_at: days(-351) }, now)).toBe(true);
    const reminded = { ...monthly, started_at: days(-700) };
    expect(reminderDue({ ...reminded, reminded_at: days(-300) }, now)).toBe(false);
    expect(reminderDue({ ...reminded, reminded_at: days(-351) }, now)).toBe(true);
  });

  it('leaves out samples and subscriptions that are already ending', () => {
    expect(reminderDue({ ...monthly, sample: true }, now)).toBe(false);
    expect(reminderDue({ ...monthly, cancel_at_period_end: true }, now)).toBe(false);
  });
});

it('says which creator, the price and how often, when it renews, how to cancel and who to ask', () => {
  const mail = renewalEmail({
    creator: 'Maria <b>& co',
    cents: 4050,
    renews: '2027-07-06T03:00:00Z',
    cancel: 'https://x/back?to=salt',
    contact: 'help@example.com',
  });
  expect(mail.subject).toBe('Your subscription to Maria <b>& co: $40.50 every month');
  expect(mail.html).not.toContain('<b>');
  for (const said of [
    ...['Maria <b>& co', '$40.50 every month', 'July 6, 2027', 'until you cancel'],
    ...['tap Cancel subscription', 'https://x/back?to=salt', 'help@example.com'],
  ])
    expect(mail.text).toContain(said);
});

it('asks for a yes to renewing, with the price, how often and a free trial', () => {
  expect(renewalConsent(500, 0)).toBe(
    'I agree that this renews by itself: $5 every month, until I cancel. I can cancel any time in Salt or at cookwithsalt.com/subscriptions.',
  );
  expect(renewalConsent(4050, 7)).toContain('free for 7 days, then $40.50 every month');
});
