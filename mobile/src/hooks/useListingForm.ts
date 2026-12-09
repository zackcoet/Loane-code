/**
 * The Add to Closet / Edit Listing form.
 *
 * Holds the draft, uploads photos, and writes the listing. Kept out of the
 * screen so the "add" and "edit" screens can share exactly the same rules
 * and can never drift apart.
 */

import { useCallback, useMemo, useState } from 'react';
import { collection, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  COLLECTIONS,
  LIMITS,
  MAX_COLORS,
  dollarsToCents,
  validateListingDraft,
  type Category,
  type ColorName,
  type Condition,
  type ImageRef,
  type IsoDate,
  type ListingDraft,
  type ListingIntent,
  type Occasion,
  type ShoeSize,
  type Size,
  type User,
} from '@loane/shared';
import { db } from '../firebase/config';
import { saveErrorMessage } from '../firebase/errors';
import { uploadFlatPhotoPng, uploadListingPhoto, type PickedPhoto } from '../lib/photo';

/** Photos in the form are either freshly picked or already uploaded. */
export type FormPhoto =
  { kind: 'local'; picked: PickedPhoto } | { kind: 'uploaded'; ref: ImageRef };

export interface ListingFormState {
  name: string;
  description: string;
  brand: string;
  category: Category | null;
  size: Size | null;
  shoeSize: ShoeSize | null;
  condition: Condition;
  occasions: Occasion[];
  /** Main colour first. Feeds "Wear it with". */
  colorNames: ColorName[];
  intent: ListingIntent | null;
  /** Kept as typed text so "12.5" behaves while she is still typing. */
  oneDay: string;
  threeDay: string;
  sevenDay: string;
  salePrice: string;
  garmentValue: string;
  /** Optional. Blank means she does not charge for cleaning. */
  cleaningFee: string;
  photos: FormPhoto[];
  /**
   * The lay-it-flat photo. Optional, and its presence is what switches
   * "Try it on" on for this piece — see docs/decisions.md for why the
   * gate exists rather than a disclaimer.
   */
  flatPhoto: FormPhoto | null;
  /** She will hand it over today if asked. */
  sameDay: boolean;
  availableNow: boolean;
  blackoutDates: IsoDate[];
}

export const EMPTY_FORM: ListingFormState = {
  name: '',
  description: '',
  brand: '',
  category: null,
  size: null,
  shoeSize: null,
  condition: 'like_new',
  occasions: [],
  colorNames: [],
  intent: null,
  oneDay: '',
  threeDay: '',
  sevenDay: '',
  salePrice: '',
  garmentValue: '',
  cleaningFee: '',
  photos: [],
  flatPhoto: null,
  sameDay: false,
  availableNow: true,
  blackoutDates: [],
};

/**
 * The flat photo's slot in the upload path. Far above the gallery
 * maximum so the two can never overwrite one another.
 */
const FLAT_PHOTO_INDEX = 99;

/** "" -> null, "25" -> 2500. Anything unparseable becomes null. */
function toCents(input: string): number | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed.replace(/[^0-9.]/g, ''));
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return dollarsToCents(parsed);
}

export function photoUri(photo: FormPhoto): string {
  return photo.kind === 'local' ? photo.picked.uri : photo.ref.url;
}

export function useListingForm(initial: ListingFormState = EMPTY_FORM) {
  const [form, setForm] = useState<ListingFormState>(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  /**
   * Replaces the whole form in one go. Used by the edit screen when the
   * listing arrives — setting fields one at a time would re-render for
   * each and risk an update loop.
   */
  const hydrate = useCallback((next: ListingFormState) => {
    setForm(next);
    setError(null);
  }, []);

  const set = useCallback(
    <K extends keyof ListingFormState>(key: K, value: ListingFormState[K]) => {
      setForm((current) => ({ ...current, [key]: value }));
      setError(null);
    },
    [],
  );

  /**
   * Tapping a colour adds it at the end, so the first one she picks is
   * the main colour. Tapping it again takes it off. A fourth is ignored
   * rather than replacing one, so nothing she chose disappears.
   */
  const toggleColor = useCallback((name: ColorName) => {
    setForm((current) => {
      if (current.colorNames.includes(name)) {
        return { ...current, colorNames: current.colorNames.filter((c) => c !== name) };
      }
      if (current.colorNames.length >= MAX_COLORS) return current;
      return { ...current, colorNames: [...current.colorNames, name] };
    });
    setError(null);
  }, []);

  const toggleOccasion = useCallback((occasion: Occasion) => {
    setForm((current) => ({
      ...current,
      occasions: current.occasions.includes(occasion)
        ? current.occasions.filter((o) => o !== occasion)
        : [...current.occasions, occasion],
    }));
    setError(null);
  }, []);

  const addPhoto = useCallback((picked: PickedPhoto) => {
    setForm((current) =>
      current.photos.length >= LIMITS.listingPhotos.max
        ? current
        : { ...current, photos: [...current.photos, { kind: 'local', picked }] },
    );
    setError(null);
  }, []);

  const removePhoto = useCallback((index: number) => {
    setForm((current) => ({
      ...current,
      photos: current.photos.filter((_, i) => i !== index),
    }));
  }, []);

  /** Move a photo to the front — the first photo is the cover. */
  /**
   * Swap one photo for its edited version, from the photo editor.
   *
   * Only a local pick can be edited. An already-uploaded photo would
   * mean re-uploading and orphaning the old file in Storage, which is
   * more machinery than "I want to crop this" deserves: remove it and
   * add it again. ListingForm says so rather than doing nothing.
   */
  const replacePhoto = useCallback((index: number, picked: PickedPhoto) => {
    setForm((current) => ({
      ...current,
      photos: current.photos.map((p, i) =>
        i === index && p.kind === 'local' ? { kind: 'local' as const, picked } : p,
      ),
    }));
  }, []);

  const makeCover = useCallback((index: number) => {
    setForm((current) => {
      const next = [...current.photos];
      const [chosen] = next.splice(index, 1);
      if (chosen) next.unshift(chosen);
      return { ...current, photos: next };
    });
  }, []);

  /** The shape the shared validator understands. */
  const draft = useMemo<ListingDraft>(
    () => ({
      name: form.name,
      description: form.description,
      brand: form.brand.trim() || null,
      category: form.category,
      size: form.size,
      shoeSize: form.shoeSize,
      condition: form.condition,
      occasions: form.occasions,
      colorNames: form.colorNames,
      intent: form.intent,
      oneDayCents: toCents(form.oneDay),
      threeDayCents: toCents(form.threeDay),
      sevenDayCents: toCents(form.sevenDay),
      salePriceCents: toCents(form.salePrice),
      garmentValueCents: toCents(form.garmentValue),
      cleaningFeeCents: toCents(form.cleaningFee),
      photoCount: form.photos.length,
    }),
    [form],
  );

  /**
   * Writes the listing.
   *
   * Photos upload first, because they need the listing id in their storage
   * path and because a half-uploaded set is better discovered before the
   * document exists than after.
   */
  const save = useCallback(
    async (owner: User, existingId?: string): Promise<string | null> => {
      const check = validateListingDraft(draft);
      if (!check.ok) {
        setError(check.error ?? 'Something is missing.');
        return null;
      }

      setSaving(true);
      setError(null);
      try {
        // A new listing needs doc(collection(...)) to mint its id.
        // doc(db, 'listings') with no id is not "a new document": the
        // Firestore SDK rejects it outright ("Document references must
        // have an even number of segments"), which is what stopped Add
        // to Closet saving at all.
        const ref = existingId
          ? doc(db, COLLECTIONS.listings, existingId)
          : doc(collection(db, COLLECTIONS.listings));

        const photos: ImageRef[] = [];
        for (const [index, photo] of form.photos.entries()) {
          photos.push(
            photo.kind === 'uploaded'
              ? photo.ref
              : await uploadListingPhoto(owner.uid, ref.id, photo.picked, index),
          );
        }

        /**
         * Uploaded under a reserved index so it can never collide with
         * a gallery photo, and so swapping it changes the stored path —
         * which is what the try-on cache key watches to know the photo
         * was replaced.
         */
        /*
          Uploaded WITHOUT recompressing when it is a cutout.

          prepareFlatPhoto returns a transparent PNG. Running that
          through the usual JPEG compressor flattens the transparency —
          to black, on most devices — which would turn a clean cutout
          into a garment on a black rectangle, and nobody would know
          why until they saw a try-on.
        */
        const flatPhoto: ImageRef | null = form.flatPhoto
          ? form.flatPhoto.kind === 'uploaded'
            ? form.flatPhoto.ref
            : form.flatPhoto.picked.uri.endsWith('.png')
              ? await uploadFlatPhotoPng(owner.uid, ref.id, form.flatPhoto.picked)
              : await uploadListingPhoto(owner.uid, ref.id, form.flatPhoto.picked, FLAT_PHOTO_INDEX)
          : null;

        const rentable = form.intent === 'rent' || form.intent === 'both';
        const sellable = form.intent === 'sell' || form.intent === 'both';

        const body = {
          id: ref.id,
          campusId: owner.campusId,
          ownerUid: owner.uid,
          owner: {
            uid: owner.uid,
            username: owner.username,
            displayName: owner.displayName,
            photoUrl: owner.photoUrl,
            campusId: owner.campusId,
            isVerified: owner.isVerified,
          },
          name: form.name.trim(),
          description: form.description.trim(),
          brand: form.brand.trim() || null,
          category: form.category!,
          size: form.size,
          shoeSize: form.shoeSize,
          condition: form.condition,
          occasions: form.occasions,
          colorNames: form.colorNames,
          photos,
          coverUrl: photos[0]?.url ?? null,
          flatPhoto: flatPhoto,
          // Her premium stays null: most lenders never change it, and
          // a number she did not choose should not be stored as if she
          // did. See Listing.sameDay.
          sameDay: { enabled: form.sameDay, premiumBps: null },
          intent: form.intent!,
          // "Available now" off means it is listed but not bookable yet.
          status: form.availableNow ? ('active' as const) : ('paused' as const),
          pricing: {
            oneDayCents: rentable ? draft.oneDayCents : null,
            threeDayCents: rentable ? draft.threeDayCents : null,
            sevenDayCents: rentable ? draft.sevenDayCents : null,
          },
          cleaningFeeCents: rentable ? draft.cleaningFeeCents : null,
          salePriceCents: sellable ? draft.salePriceCents : null,
          garmentValueCents: draft.garmentValueCents ?? 0,
          // MVP: every rental request needs the lender's approval.
          requiresApproval: true,
          blackoutDates: form.blackoutDates,
          // Derived by a Cloud Function; never written from the app.
          suspendedReason: null,
          removedAt: null,
          updatedAt: serverTimestamp(),
        };

        if (existingId) {
          await updateDoc(ref, body);
        } else {
          await setDoc(ref, {
            ...body,
            stats: { viewCount: 0, saveCount: 0, tagCount: 0, completedRentals: 0 },
            createdAt: serverTimestamp(),
          });
        }

        return ref.id;
      } catch (err) {
        // "Check your connection" was wrong and actively misleading:
        // the real failure here was the server refusing the write, and
        // blaming her wifi sent her retrying something that could never
        // work. Tell the truth about which of the two it was.
        setError(saveErrorMessage(err));
        return null;
      } finally {
        setSaving(false);
      }
    },
    [draft, form],
  );

  return {
    form,
    hydrate,
    set,
    toggleOccasion,
    toggleColor,
    addPhoto,
    removePhoto,
    replacePhoto,
    makeCover,
    draft,
    error,
    setError,
    saving,
    save,
  };
}
