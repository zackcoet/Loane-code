import { describe, expect, it } from 'vitest';
import { validateDateRange } from '../index';

describe('rental length', () => {
  const today = '2026-10-01';
  const ask = (endDate: string) => validateDateRange({ startDate: '2026-10-05', endDate }, today);

  it('accepts 3 and 7 days', () => {
    expect(ask('2026-10-08').ok).toBe(true);
    expect(ask('2026-10-12').ok).toBe(true);
  });

  it('refuses one day, even if the phone asks for it', () => {
    expect(ask('2026-10-06')).toEqual({ ok: false, error: 'Rentals are 3 or 7 days.' });
  });
});
