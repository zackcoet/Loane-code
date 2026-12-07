/**
 * Handing a photo to the photo editor screen and getting it back.
 *
 * Expo Router passes strings between screens, not objects and not
 * replies. So the photo waits here while the editor is open, and the
 * screen that opened it awaits a promise that the editor settles: with
 * the edited photo on Done, or null on Cancel.
 *
 *   const edited = await openEditor(photo);
 *   if (edited) replace(edited);
 *
 * One edit at a time. Opening a second one settles the first as
 * cancelled, so no caller is ever left waiting forever.
 */

import { useCallback } from 'react';
import { useRouter } from 'expo-router';
import type { PickedPhoto } from './photo';

let pending: { photo: PickedPhoto; resolve: (result: PickedPhoto | null) => void } | null =
  null;

/** The photo the editor should show. Null if it was opened by mistake. */
export function photoBeingEdited(): PickedPhoto | null {
  return pending?.photo ?? null;
}

/** The editor is done: the edited photo, or null for Cancel. */
export function finishPhotoEdit(result: PickedPhoto | null) {
  const current = pending;
  pending = null;
  current?.resolve(result);
}

/** Opens the editor on a photo; resolves when she leaves it. */
export function usePhotoEditor() {
  const router = useRouter();
  return useCallback(
    (photo: PickedPhoto) => {
      finishPhotoEdit(null);
      const result = new Promise<PickedPhoto | null>((resolve) => {
        pending = { photo, resolve };
      });
      router.push('/edit-photo');
      return result;
    },
    [router],
  );
}
