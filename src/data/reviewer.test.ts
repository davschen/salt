import { reviewer } from '../../supabase/functions/_shared/reviewer';

const set = { email: 'A@b.co', code: '482913', until: '2027-02-20' };
const now = new Date('2027-02-01T12:00:00Z');
const given = { email: ' a@B.co ', code: '482913' };

it('opens for one account and one code', () => {
  expect(reviewer(set, given, now)).toBe('right');
  expect(reviewer(set, { ...given, code: '482914' }, now)).toBe('wrong');
  expect(reviewer(set, { ...given, email: 'c@b.co' }, now)).toBe('other');
  for (const odd of [null, {}, { email: 1, code: 2 }])
    expect(reviewer(set, odd, now)).toBe('other');
});

it('is shut unless all three are set, and shuts by itself', () => {
  for (const left of ['email', 'code', 'until'])
    expect(reviewer({ ...set, [left]: undefined }, given, now)).toBe('shut');
  expect(reviewer(set, given, new Date('2027-02-21T00:00:00Z'))).toBe('shut');
  // Too far ahead is a mistake, and so is a short code.
  expect(reviewer({ ...set, until: '2027-06-01' }, given, now)).toBe('shut');
  expect(reviewer({ ...set, code: '1234' }, { ...given, code: '1234' }, now)).toBe('shut');
});
