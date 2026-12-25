import * as fc from 'fast-check';
import { ExactTime, timeAgo } from './time-ago';

const NOW = Date.parse('2026-12-24T18:00:00Z');

describe('timeAgo', () => {
  it.each([
    ['2026-12-24T17:59:01Z', 'just now'],
    ['2026-12-24T17:59:00Z', '1 minute ago'],
    ['2026-12-24T17:00:01Z', '59 minutes ago'],
    ['2026-12-24T17:00:00Z', '1 hour ago'],
    ['2026-12-23T18:00:01Z', '23 hours ago'],
    ['2026-12-23T18:00:00Z', 'yesterday'],
    ['2026-12-18T18:00:00Z', '6 days ago'],
    ['2026-12-17T18:00:00Z', 'last week'],
    ['2026-11-24T18:00:00Z', 'last month'],
    ['2016-12-24T18:00:00Z', '10 years ago'],
  ])('%s is %s', (date, text) => {
    expect(timeAgo(date, NOW)).toBe(text);
  });

  it('does not look into the future, even if the clocks do not agree', async () => {
    await fc.assert(
      fc.property(fc.nat(10 * 365 * 24 * 3600), (seconds) => {
        const date = new Date(NOW + seconds * 1000).toISOString();
        expect(timeAgo(date, NOW)).toBe('just now');
      }),
    );
  });
});

describe('ExactTime', () => {
  it('has the day and the minute', () => {
    const date = new Date(2026, 11, 24, 18, 30);
    expect(new ExactTime().transform(date.toISOString())).toMatch(/^Dec 24, 2026, 6:30\sPM$/);
  });
});
