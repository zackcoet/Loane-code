/**
 * Pieces she has rented and actually had, for tagging in her own looks.
 *
 * Same stages the server accepts (TAGGABLE_RENTAL_STATUSES), so the
 * picker never offers a piece createPost would refuse. Only pieces still
 * active: a tag on a piece nobody can rent leads nowhere.
 */

import { useEffect, useMemo, useState } from 'react';
import { collection, documentId, getDocs, query, where } from 'firebase/firestore';
import { COLLECTIONS, TAGGABLE_RENTAL_STATUSES, type Listing } from '@loane/shared';
import { db } from '../firebase/config';
import { useMyBookings } from './useBookings';

/** Firestore's cap on an `in` query. */
const MAX_IN = 30;

export function useRentedListings() {
  const { bookings, loading: loadingBookings } = useMyBookings('renting');
  const [items, setItems] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);

  // Most recent rental first, each piece once. A string key so the
  // effect re-runs when the set changes, not on every snapshot.
  const ids = useMemo(() => {
    const had = bookings.filter((b) =>
      (TAGGABLE_RENTAL_STATUSES as readonly string[]).includes(b.status),
    );
    return [...new Set(had.map((b) => b.listingId))].slice(0, MAX_IN);
  }, [bookings]);
  const key = ids.join(',');

  useEffect(() => {
    if (loadingBookings) return;
    if (ids.length === 0) {
      setItems([]);
      setLoading(false);
      return;
    }
    let live = true;
    getDocs(query(collection(db, COLLECTIONS.listings), where(documentId(), 'in', ids)))
      .then((snap) => {
        if (!live) return;
        const byId = new Map(snap.docs.map((d) => [d.id, { ...(d.data() as Listing), id: d.id }]));
        setItems(
          ids
            .map((id) => byId.get(id))
            .filter((l): l is Listing => l != null && l.status === 'active'),
        );
      })
      .catch((error) => {
        console.warn('[Loane] rented listings failed', error);
        if (live) setItems([]);
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [key, loadingBookings]);

  return { items, loading };
}
