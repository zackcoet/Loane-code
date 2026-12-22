/**
 * "Similar pieces" — the row at the bottom of a listing, so the page is
 * not a dead end.
 *
 * Two plain queries on her campus, both already indexed for Discover:
 * the same category, and the same first occasion. Merged, then ranked
 * here — category AND occasion first, then same size, then newest.
 * Ranking in the app is fine at this size; both queries are capped.
 *
 * DELIBERATELY only existing indexes. The emulator does not enforce
 * indexes, so a query that needs a new one passes on a laptop and fails
 * in production. That is exactly how the hourly booking sweep broke.
 *
 * Read once rather than watched: a row that reshuffles while she is
 * looking at it is worse than one that is a minute stale.
 */

import { useEffect, useState } from 'react';
import { collection, getDocs, limit, orderBy, query, where } from 'firebase/firestore';
import { COLLECTIONS, type Listing } from '@loane/shared';
import { db } from '../firebase/config';
import { useHiddenUids } from './useBlocks';

const PER_QUERY = 20;
const SHOWN = 8;

export function useSimilarListings(listing: Listing | null | undefined) {
  const hidden = useHiddenUids();
  const [items, setItems] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);

  const id = listing?.id;
  const campusId = listing?.campusId;
  const category = listing?.category;
  const occasion = listing?.occasions[0];

  useEffect(() => {
    if (!listing || !campusId || !category) {
      setItems([]);
      setLoading(false);
      return;
    }
    let live = true;
    setLoading(true);

    const active = [where('campusId', '==', campusId), where('status', '==', 'active')];
    const sameCategory = query(
      collection(db, COLLECTIONS.listings),
      ...active,
      where('category', '==', category),
      orderBy('createdAt', 'desc'),
      limit(PER_QUERY),
    );
    const sameOccasion = occasion
      ? query(
          collection(db, COLLECTIONS.listings),
          ...active,
          where('occasions', 'array-contains', occasion),
          orderBy('createdAt', 'desc'),
          limit(PER_QUERY),
        )
      : null;

    Promise.all([getDocs(sameCategory), sameOccasion ? getDocs(sameOccasion) : null])
      .then(([byCategory, byOccasion]) => {
        if (!live) return;
        const found = new Map<string, Listing>();
        for (const snap of [byCategory, byOccasion]) {
          snap?.docs.forEach((d) => found.set(d.id, { ...(d.data() as Listing), id: d.id }));
        }
        found.delete(listing.id);
        setItems(rank(listing, [...found.values()]));
      })
      .catch((error) => {
        // A missing suggestion row is not worth an error on screen. It
        // IS worth a log line, so a broken query does not go unnoticed.
        console.warn('[Loane] similar listings failed', error);
        if (live) setItems([]);
      })
      .finally(() => {
        if (live) setLoading(false);
      });

    return () => {
      live = false;
    };
    // Keyed on what the queries actually use, not the listing object,
    // which is a new object on every snapshot of the page above.
  }, [id, campusId, category, occasion]);

  return {
    items: items.filter((l) => !hidden.has(l.ownerUid)).slice(0, SHOWN),
    loading,
  };
}

/** Best match first. Ties keep the newest-first order of the queries. */
function rank(target: Listing, candidates: Listing[]): Listing[] {
  const score = (l: Listing) =>
    (l.category === target.category ? 2 : 0) +
    (l.occasions.some((o) => target.occasions.includes(o)) ? 2 : 0) +
    (sameSize(l, target) ? 1 : 0);

  return [...candidates].sort((a, b) => score(b) - score(a) || millis(b) - millis(a));
}

/** createdAt arrives as a Firestore Timestamp; see Timestampish. */
function millis(l: Listing): number {
  const t = l.createdAt;
  if (typeof t === 'number') return t;
  if (typeof t === 'string') return Date.parse(t) || 0;
  if (t instanceof Date) return t.getTime();
  return t ? t.seconds * 1000 : 0;
}

function sameSize(a: Listing, b: Listing): boolean {
  if (a.size && b.size) return a.size === b.size;
  if (a.shoeSize && b.shoeSize) return a.shoeSize === b.shoeSize;
  return false;
}
