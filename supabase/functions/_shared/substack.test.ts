import { bridgeEnd, paidEmails, parseCsv, planImport } from './substack';

describe('parseCsv', () => {
  it('reads quotes, doubled quotes, commas and line breaks inside quotes', () => {
    expect(parseCsv('\uFEFFa,b\r\n"x, y","say ""hi"""\n"two\nlines",z\n')).toEqual([
      ['a', 'b'],
      ['x, y', 'say "hi"'],
      ['two\nlines', 'z'],
    ]);
  });
});

describe('paidEmails', () => {
  it('keeps paying rows only, lowercased and once each', () => {
    const csv = [
      'Email,Name,Subscription type,Created',
      'Ann@Example.com,Ann,Paid,2026-01-01',
      'bo@example.com,Bo,Free,2026-01-02',
      'cy@example.com,Cy,Founding member,2026-01-03',
      'di@example.com,Di,Comp,2026-01-04',
      'ann@example.com,Ann again,Paid,2026-01-05',
      'not-an-email,X,Paid,2026-01-06',
      'ed@example.com,Ed,Gift (paid),2026-01-07',
      'fi@example.com,Fi,Annual,2026-01-08',
    ].join('\n');
    expect(paidEmails(csv)).toEqual(['ann@example.com', 'cy@example.com', 'fi@example.com']);
  });

  it('takes every row of a list with no type column', () => {
    expect(paidEmails('email\nA@x.com\nb@x.com\n')).toEqual(['a@x.com', 'b@x.com']);
  });

  it('finds nothing without an email column', () => {
    expect(paidEmails('name,type\nAnn,Paid\n')).toEqual([]);
  });
});

describe('planImport', () => {
  it('adds new fans and removes those missing from the new list', () => {
    expect(planImport(['a@x.com', 'b@x.com'], ['b@x.com', 'c@x.com'])).toEqual({
      added: ['c@x.com'],
      removed: ['a@x.com'],
    });
  });
});

it('ends the bridge 90 days after the first import', () => {
  expect(bridgeEnd(new Date('2026-12-21T00:00:00Z')).toISOString()).toBe(
    '2027-03-21T00:00:00.000Z',
  );
});
