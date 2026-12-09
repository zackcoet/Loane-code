/**
 * "Wear it with" — what completes an outfit around this piece.
 *
 * Two sources, in this order:
 *
 *   1. REAL LOOKS. Pieces tagged in the same post as this one. Somebody
 *      actually wore them together, which beats any rule we could
 *      write. Each carries how many looks it appeared in.
 *   2. THE STYLING RULES in shared/src/styling.ts, over this campus's
 *      pieces in the complementary categories, to fill the row.
 *
 * Only indexes that already exist (campus + status + category, the same
 * one Discover uses) and reads by id. The emulator does not enforce
 * indexes; production does.
 *
 * Read once, not watched: a row that reshuffles under her thumb is
 * worse than one a minute stale.
 */

import { useEffect, useMemo, useState } from 'react';
import { collection, documentId, getDocs, limit, orderBy, query, where } from 'firebase/firestore';
import { COLLECTIONS, WEAR_WITH, rankWearWith, type Listing, type Post } from '@loane/shared';
import { db } from '../firebase/config';
import { useHiddenUids } from './useBlocks';

const PER_CATEGORY = 15;
const SHOWN = 10;
/** Firestore's cap on an `in` query. */
const MAX_IN = 30;

export interface WearWithItem {
  listing: Listing;
  /** How many looks it was styled in with this piece. 0 = from the rules. */
  lookCount: number;
}

export function useWearWith(listing: Listing | null | undefined, looks: Post[]) {
  const hidden = useHiddenUids();
  const [fromLooks, setFromLooks] = useState<WearWithItem[]>([]);
  const [fromRules, setFromRules] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);

  const id = listing?.id;
  const campusId = listing?.campusId;

  // Pieces worn alongside this one, counted across looks. A string key
  // so the effect below re-runs when the set changes, not on every new
  // array from the snapshot above.
  const coTagged = useMemo(() => {
    const counts = new Map<string, number>();
    for (const post of looks) {
      for (const other of new Set(post.taggedListingIds)) {
        if (other !== id) counts.set(other, (counts.get(other) ?? 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, MAX_IN);
  }, [looks, id]);
  const coTaggedKey = coTagged.map(([k, n]) => `${k}:${n}`).join(',');

  useEffect(() => {
    if (!listing || !campusId || coTagged.length === 0) {
      setFromLooks([]);
      return;
    }
    let live = true;
    getDocs(
      query(
        collection(db, COLLECTIONS.listings),
        where(
          documentId(),
          'in',
          coTagged.map(([k]) => k),
        ),
      ),
    )
      .then((snap) => {
        if (!live) return;
        const counts = new Map(coTagged);
        setFromLooks(
          snap.docs
            .map((d) => ({ ...(d.data() as Listing), id: d.id }))
            // Rentable now, and on her campus. A look can outlive a piece.
            .filter((l) => l.status === 'active' && l.campusId === campusId)
            .map((l) => ({ listing: l, lookCount: counts.get(l.id) ?? 0 }))
            .sort((a, b) => b.lookCount - a.lookCount),
        );
      })
      .catch((error) => {
        console.warn('[Loane] wear-it-with looks failed', error);
        if (live) setFromLooks([]);
      });
    return () => {
      live = false;
    };
  }, [id, campusId, coTaggedKey]);

  useEffect(() => {
    if (!listing || !campusId) {
      setFromRules([]);
      setLoading(false);
      return;
    }
    let live = true;
    setLoading(true);

    const base = collection(db, COLLECTIONS.listings);
    Promise.all(
      WEAR_WITH[listing.category].map((category) =>
        getDocs(
          query(
            base,
            where('campusId', '==', campusId),
            where('status', '==', 'active'),
            where('category', '==', category),
            orderBy('createdAt', 'desc'),
            limit(PER_CATEGORY),
          ),
        ),
      ),
    )
      .then((snaps) => {
        if (!live) return;
        const candidates = snaps.flatMap((snap) =>
          snap.docs.map((d) => ({ ...(d.data() as Listing), id: d.id })),
        );
        setFromRules(rankWearWith(listing, candidates, SHOWN * 2));
      })
      .catch((error) => {
        // A missing row is not worth an error on screen; a broken query
        // is worth a log line so it does not go unnoticed.
        console.warn('[Loane] wear-it-with rules failed', error);
        if (live) setFromRules([]);
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
    // Keyed on what the queries use, not the listing object, which is
    // new on every snapshot of the page above.
  }, [id, campusId, listing?.category]);

  const items = useMemo(() => {
    const seen = new Set(fromLooks.map((i) => i.listing.id));
    return [
      ...fromLooks,
      ...fromRules.filter((l) => !seen.has(l.id)).map((l) => ({ listing: l, lookCount: 0 })),
    ]
      .filter((i) => !hidden.has(i.listing.ownerUid))
      .slice(0, SHOWN);
  }, [fromLooks, fromRules, hidden]);

  return { items, loading };
}
