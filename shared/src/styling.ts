/**
 * "Wear it with" — the styling rules.
 *
 * Written down the way a stylist thinks, so they can be argued with and
 * tuned in one place:
 *
 *   1. COMPLETE the outfit, never repeat it. A top wants bottoms, shoes,
 *      a bag, jewellery — never another top.
 *   2. SAME OCCASION. A Gameday top gets Gameday shorts, not a formal
 *      skirt. Every listing already says what it is for.
 *   3. COLOURS THAT WORK. Neutrals go with anything; one pop of colour
 *      on a neutral is the classic formula; matching tones go; two loud
 *      prints do not.
 *   4. Small nudges: same size, same closet (one handoff for the whole
 *      outfit), and the school colours on Gameday.
 *
 * Real looks beat all of this: two pieces a student actually wore
 * together are ranked first by the hook that calls these. The rules are
 * what fill the row until enough looks exist.
 *
 * Pure functions, no Firestore, so they are cheap to test and the same
 * rules could run server-side later.
 */

import type { Category, ColorName, Occasion } from './constants';
import type { Listing } from './types/listing';

/**
 * What completes each category, most important first. The order is
 * also the order the row cycles through, so a top shows bottoms, then
 * shoes, then outerwear before a second pair of bottoms.
 */
export const WEAR_WITH: Record<Category, Category[]> = {
  tops: ['bottoms', 'shoes', 'outerwear', 'bags', 'jewelry'],
  bottoms: ['tops', 'shoes', 'outerwear', 'bags', 'jewelry'],
  dresses: ['shoes', 'outerwear', 'bags', 'jewelry', 'accessories'],
  sets: ['shoes', 'bags', 'jewelry', 'outerwear'],
  outerwear: ['dresses', 'tops', 'bottoms', 'shoes'],
  shoes: ['dresses', 'sets', 'tops', 'bottoms'],
  bags: ['dresses', 'sets', 'tops', 'shoes'],
  accessories: ['dresses', 'tops', 'sets'],
  jewelry: ['dresses', 'tops', 'sets'],
};

/** Go with anything. Metallics count: gold and silver are jewellery-neutral. */
const NEUTRALS: ReadonlySet<ColorName> = new Set([
  'black',
  'white',
  'cream',
  'tan',
  'brown',
  'grey',
  'denim',
  'navy',
  'gold',
  'silver',
]);

/** Two brights that are a look rather than a clash. Order does not matter. */
const BRIGHT_PAIRS: ReadonlyArray<[ColorName, ColorName]> = [
  ['pink', 'red'],
  ['pink', 'green'],
  ['pink', 'orange'],
  ['pink', 'garnet'],
  ['blue', 'yellow'],
  ['red', 'garnet'],
];

/**
 * School colours by campus, for the Gameday nudge. Only South Carolina
 * so far; a campus missing here simply gets no nudge.
 */
const SCHOOL_COLORS: Record<string, ColorName[]> = {
  'university-of-south-carolina': ['garnet', 'black', 'white'],
};

/** How well two colours sit together. Positive is good, negative clashes. */
export function colorScore(a: ColorName | undefined, b: ColorName | undefined): number {
  // No colour recorded: no opinion. Older listings and quick adds land
  // here, and they should not be punished for it.
  if (!a || !b) return 0;
  if (a === 'print' && b === 'print') return -3;
  if (a === 'print' || b === 'print') {
    // A print wants a quiet partner.
    const other = a === 'print' ? b : a;
    return NEUTRALS.has(other) ? 2 : 0;
  }
  if (a === b) return 2; // tonal / monochrome
  const aNeutral = NEUTRALS.has(a);
  const bNeutral = NEUTRALS.has(b);
  if (aNeutral && bNeutral) return 2;
  if (aNeutral || bNeutral) return 3; // one pop of colour on a neutral
  const paired = BRIGHT_PAIRS.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  return paired ? 2 : -2;
}

function mainColor(l: Pick<Listing, 'colorNames'>): ColorName | undefined {
  return l.colorNames[0] as ColorName | undefined;
}

function sharesOccasion(a: Occasion[], b: Occasion[]): boolean {
  return a.some((o) => b.includes(o));
}

/**
 * How well `candidate` completes an outfit built around `piece`.
 *
 * Returns null when it should not be suggested at all: not a
 * complementary category, or nothing tying the two together.
 */
export function wearWithScore(piece: Listing, candidate: Listing): number | null {
  if (candidate.id === piece.id) return null;
  const wanted = WEAR_WITH[piece.category];
  const rank = wanted.indexOf(candidate.category);
  if (rank < 0) return null;

  const occasion = sharesOccasion(piece.occasions, candidate.occasions);
  const colors = colorScore(mainColor(piece), mainColor(candidate));

  // The gate. Without a shared occasion or colours we KNOW work, a
  // suggestion is a guess, and a bad suggestion costs more trust than
  // a short row. A clash is out even when the occasion matches.
  if (colors < 0) return null;
  if (!occasion && colors < 2) return null;

  let score = (occasion ? 3 : 0) + colors;

  // Same size only means something between pieces sized the same way.
  if (piece.size && candidate.size && piece.size === candidate.size) score += 1;
  // One handoff picks up the whole outfit.
  if (candidate.ownerUid === piece.ownerUid) score += 1;

  const school = SCHOOL_COLORS[piece.campusId];
  if (
    school &&
    piece.occasions.includes('gameday') &&
    candidate.occasions.includes('gameday') &&
    candidate.colorNames.some((c) => school.includes(c as ColorName))
  ) {
    score += 2;
  }
  return score;
}

/**
 * Ranks candidates into a row that builds an outfit rather than a list
 * of one category: the best of each complementary category in turn
 * (bottoms, shoes, outerwear…), then the second best of each, and so on.
 */
export function rankWearWith(piece: Listing, candidates: Listing[], max: number): Listing[] {
  const byCategory = new Map<Category, { listing: Listing; score: number }[]>();
  for (const candidate of candidates) {
    const score = wearWithScore(piece, candidate);
    if (score == null) continue;
    const bucket = byCategory.get(candidate.category) ?? [];
    bucket.push({ listing: candidate, score });
    byCategory.set(candidate.category, bucket);
  }
  for (const bucket of byCategory.values()) bucket.sort((a, b) => b.score - a.score);

  const order = WEAR_WITH[piece.category].filter((c) => byCategory.has(c));
  const out: Listing[] = [];
  for (let round = 0; out.length < max; round++) {
    let added = false;
    for (const category of order) {
      const next = byCategory.get(category)![round];
      if (next && out.length < max) {
        out.push(next.listing);
        added = true;
      }
    }
    if (!added) break;
  }
  return out;
}
