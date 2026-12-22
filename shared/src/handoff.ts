/**
 * Drop-off and return photos, and when the return unlocks.
 *
 * Ella's rental flow (2026-12-13): the lender photographs the garment and
 * the spot she left it; at the end, the renter does the same in return.
 * Two photos each way, always in this order, so the record reads the
 * same on both sides of a dispute:
 *
 *   [0]  the garment, showing its condition
 *   [1]  where it was left
 *
 * The renter's return photos unlock on the LAST DAY of the rental, not
 * before. Returning early is not forbidden in principle, but a return
 * photo taken three days early says nothing about the state it came
 * back in, which is the whole point of it.
 */
import { addDays } from './dates';
import type { IsoDate } from './types/common';

export const HANDOFF_PHOTO_COUNT = 2;

/** What each photo slot asks for. Index matches the order above. */
export const HANDOFF_PHOTO_SLOTS = [
  { title: 'The garment', hint: 'Show its condition: front, and anything worth noting.' },
  { title: 'Where you left it', hint: 'The spot you dropped it off, so there is no question.' },
] as const;

/**
 * The campus's own calendar. Every campus is USC for now; when a second
 * campus launches this moves onto the Campus document.
 */
export const CAMPUS_TIME_ZONE = 'America/New_York';

/** Today's date on the campus calendar, "2026-10-04". */
export function campusToday(now: Date = new Date(), timeZone = CAMPUS_TIME_ZONE): IsoDate {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/**
 * The first day the renter may record her return: the rental's last
 * day. `endDate` is exclusive, so that is the day before it.
 */
export function returnUnlocksOn(endDate: IsoDate): IsoDate {
  return addDays(endDate, -1);
}

export function canRecordReturn(endDate: IsoDate | null, today: IsoDate): boolean {
  if (!endDate) return true;
  return today >= returnUnlocksOn(endDate);
}
