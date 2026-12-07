/**
 * Picking, shrinking and uploading a profile photo.
 *
 * Phones take enormous photos. A modern iPhone shot is several megabytes,
 * and uploading that to show an 80pt avatar wastes her data, her battery
 * and our storage bill. So every image is resized and re-compressed on the
 * device before a single byte leaves it — the Storage rules' 8 MB cap is a
 * backstop, not the normal path.
 */

import { Alert, Linking } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { storagePaths, type ImageRef } from '@loane/shared';
import { storage } from '../firebase/config';

/** Profile photos are shown at most at ~200pt, so 800px is generous. */
const PROFILE_MAX_EDGE = 800;
/** Listing photos fill the screen in a carousel, so they need more. */
const LISTING_MAX_EDGE = 1600;
const QUALITY = 0.7;

export type PhotoSource = 'camera' | 'library';

export interface PickedPhoto {
  uri: string;
  width: number;
  height: number;
}

/**
 * Camera access, asked for only when she chooses the camera.
 *
 * If she has said no before, iOS will not ask again, and returning null
 * quietly made "Take a photo" look broken. So she is told why and given
 * the one place she can change it.
 */
async function cameraAllowed(): Promise<boolean> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (permission.granted) return true;
  Alert.alert(
    'Camera is off for this app',
    'Turn on camera access in Settings to take a photo, or choose one from your library instead.',
    [
      { text: 'Not now', style: 'cancel' },
      { text: 'Open Settings', onPress: () => void Linking.openSettings() },
    ],
  );
  return false;
}

/**
 * Opens the camera or the photo library.
 * Returns null when she cancels or turns down the camera.
 *
 * THE LIBRARY ASKS FOR NO PERMISSION. The system photo picker runs
 * outside the app and hands back only the photo she taps, so it needs no
 * access to her camera roll. Asking anyway was the bug: anyone who had
 * once said "Don't Allow" tapped "Change profile photo" and nothing at
 * all happened, because a refused permission returned null silently.
 */
export async function pickPhoto(
  source: PhotoSource,
  /**
   * 'square' opens the crop tool locked to a square — right for an
   * avatar, which is always rendered in a circle.
   *
   * 'free' KEEPS THE WHOLE PHOTO and opens no crop tool at all.
   *
   * It used to pass `aspect: undefined` alongside `allowsEditing: true`
   * and hope for a free-form crop. On iOS that does not exist:
   * allowsEditing always presents a square crop tool, whatever aspect
   * says. So a full-length dress arrived in the closet as a square
   * chopped out of the middle, which is what Ella reported. The only
   * way to keep a portrait photo whole is not to open the editor.
   */
  shape: 'square' | 'free' = 'square',
): Promise<PickedPhoto | null> {
  if (source === 'camera' && !(await cameraAllowed())) return null;

  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    allowsEditing: shape === 'square',
    ...(shape === 'square' ? { aspect: [1, 1] as [number, number] } : {}),
    quality: 1,
  };

  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);

  if (result.canceled || result.assets.length === 0) return null;

  const asset = result.assets[0]!;
  return {
    uri: asset.uri,
    width: asset.width ?? LISTING_MAX_EDGE,
    height: asset.height ?? LISTING_MAX_EDGE,
  };
}

/**
 * Opens the photo library with multi-select, the way Instagram does.
 *
 * iOS's own picker already numbers each selection in the order it was
 * tapped, which is the behaviour we want, so we use it rather than
 * building a grid. The bigger reason is permissions: a custom grid needs
 * the whole camera roll, while the system picker works with iOS's
 * "selected photos only" mode. Asking a student for her entire library
 * before her first post is a privacy ask we do not need to make.
 *
 * No crop here. On iOS `allowsEditing` is ignored for a multi-selection,
 * so cropping happens afterwards on the Arrange screen.
 *
 * Returns an empty array when she cancels.
 */
export async function pickPhotos(limit: number): Promise<PickedPhoto[]> {
  // No permission request, for the reason on pickPhoto: the system
  // picker needs none, and a refused one used to stop this silently.
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: limit,
    orderedSelection: true,
    quality: 1,
  });

  if (result.canceled) return [];

  return result.assets.map((asset) => ({
    uri: asset.uri,
    width: asset.width ?? LISTING_MAX_EDGE,
    height: asset.height ?? LISTING_MAX_EDGE,
  }));
}

/**
 * Quality for the in-between steps of the photo editor (rotate, flip).
 *
 * High on purpose: she can rotate four times and flip twice before she
 * is done, and each step re-encodes the JPEG. The real squeeze happens
 * once, at upload, in compressPhoto.
 */
const EDIT_QUALITY = 0.95;

/**
 * The photo re-read the right way up, with its true pixel size.
 *
 * For the photo editor, which crops by pixel. The picker reports a size,
 * but for a photo stored sideways with a "rotate me" note (common for
 * portrait iPhone shots) that size can be the stored one, not the one
 * she sees. Passing it through the manipulator once applies the note and
 * reports the size the later crop will actually use.
 */
export async function uprightPhoto(photo: PickedPhoto): Promise<PickedPhoto> {
  const result = await ImageManipulator.manipulateAsync(photo.uri, [], {
    compress: EDIT_QUALITY,
    format: ImageManipulator.SaveFormat.JPEG,
  });
  return { uri: result.uri, width: result.width, height: result.height };
}

/** Turn a photo a quarter turn clockwise. For the photo editor. */
export async function rotatePhoto(photo: PickedPhoto): Promise<PickedPhoto> {
  const result = await ImageManipulator.manipulateAsync(photo.uri, [{ rotate: 90 }], {
    compress: EDIT_QUALITY,
    format: ImageManipulator.SaveFormat.JPEG,
  });
  return { uri: result.uri, width: result.width, height: result.height };
}

/** Mirror a photo left to right. For the photo editor. */
export async function flipPhoto(photo: PickedPhoto): Promise<PickedPhoto> {
  const result = await ImageManipulator.manipulateAsync(
    photo.uri,
    [{ flip: ImageManipulator.FlipType.Horizontal }],
    { compress: EDIT_QUALITY, format: ImageManipulator.SaveFormat.JPEG },
  );
  return { uri: result.uri, width: result.width, height: result.height };
}

/**
 * Crops a photo to an arbitrary rectangle, given in FRACTIONS of the
 * image (0-1), so the caller never has to know the pixel dimensions.
 */
export async function cropPhoto(
  photo: PickedPhoto,
  rect: { x: number; y: number; width: number; height: number },
): Promise<PickedPhoto> {
  const originX = Math.round(rect.x * photo.width);
  const originY = Math.round(rect.y * photo.height);
  // Never let rounding push the crop past the edge; ImageManipulator
  // throws rather than clamping.
  const width = Math.min(Math.round(rect.width * photo.width), photo.width - originX);
  const height = Math.min(Math.round(rect.height * photo.height), photo.height - originY);
  if (width <= 0 || height <= 0) return photo;

  const result = await ImageManipulator.manipulateAsync(
    photo.uri,
    [{ crop: { originX, originY, width, height } }],
    { compress: QUALITY, format: ImageManipulator.SaveFormat.JPEG },
  );
  return { uri: result.uri, width: result.width, height: result.height };
}

/** Resizes the long edge down and re-compresses as JPEG. */
export async function compressPhoto(
  photo: PickedPhoto,
  maxEdge: number = PROFILE_MAX_EDGE,
): Promise<PickedPhoto> {
  const longEdge = Math.max(photo.width, photo.height);
  if (longEdge <= maxEdge) return photo;

  const resize = photo.width >= photo.height ? { width: maxEdge } : { height: maxEdge };

  const result = await ImageManipulator.manipulateAsync(photo.uri, [{ resize }], {
    compress: QUALITY,
    format: ImageManipulator.SaveFormat.JPEG,
  });

  return { uri: result.uri, width: result.width, height: result.height };
}

/**
 * Uploads to `users/{uid}/profile/…` and returns the public URL.
 *
 * The path carries her uid, and the Storage rules check that it matches the
 * signed-in user — which is what stops anyone writing into someone else's
 * folder.
 */
export async function uploadProfilePhoto(uid: string, photo: PickedPhoto): Promise<string> {
  const compressed = await compressPhoto(photo, PROFILE_MAX_EDGE);

  // React Native has no File object; fetching the local uri gives a Blob.
  const response = await fetch(compressed.uri);
  const blob = await response.blob();

  // A fresh name each time, so a changed photo is never served from cache.
  const fileName = `avatar-${Date.now()}.jpg`;
  const target = ref(storage, storagePaths.profilePhoto(uid, fileName));

  await uploadBytes(target, blob, { contentType: 'image/jpeg' });
  return getDownloadURL(target);
}

/**
 * Uploads one post photo and returns the stored reference.
 *
 * Same treatment as a listing photo — a look fills the feed, so it needs
 * the resolution.
 */
export async function uploadPostPhoto(
  uid: string,
  postDraftId: string,
  photo: PickedPhoto,
  index: number,
): Promise<ImageRef> {
  const compressed = await compressPhoto(photo, LISTING_MAX_EDGE);

  const response = await fetch(compressed.uri);
  const blob = await response.blob();

  const fileName = `${index}-${Date.now()}.jpg`;
  const path = storagePaths.postPhoto(uid, postDraftId, fileName);
  const target = ref(storage, path);

  await uploadBytes(target, blob, { contentType: 'image/jpeg' });
  const url = await getDownloadURL(target);

  return { path, url, width: compressed.width, height: compressed.height };
}

/**
 * Uploads one garment photo and returns the stored reference.
 *
 * Listing photos are the product — they fill a carousel — so they are
 * resized to 1600px rather than 800, and still land far under the Storage
 * rules' 8 MB cap.
 */
export async function uploadListingPhoto(
  uid: string,
  listingId: string,
  photo: PickedPhoto,
  index: number,
): Promise<ImageRef> {
  const compressed = await compressPhoto(photo, LISTING_MAX_EDGE);

  const response = await fetch(compressed.uri);
  const blob = await response.blob();

  const fileName = `${index}-${Date.now()}.jpg`;
  const path = storagePaths.listingPhoto(uid, listingId, fileName);
  const target = ref(storage, path);

  await uploadBytes(target, blob, { contentType: 'image/jpeg' });
  const url = await getDownloadURL(target);

  return { path, url, width: compressed.width, height: compressed.height };
}

/**
 * Uploads a condition photo for a booking — drop-off, return, or a
 * reported problem.
 *
 * With no payments during beta these photos ARE the protection. There is
 * no hold to draw on and no claim to make against a card; a
 * before-and-after record is the only thing either side can point at.
 */
export async function uploadBookingPhoto(
  uid: string,
  bookingId: string,
  photo: PickedPhoto,
  index: number,
): Promise<ImageRef> {
  const compressed = await compressPhoto(photo, LISTING_MAX_EDGE);

  const response = await fetch(compressed.uri);
  const blob = await response.blob();

  const fileName = `${index}.jpg`;
  const path = storagePaths.bookingPhoto(uid, bookingId, fileName);
  const target = ref(storage, path);

  await uploadBytes(target, blob, { contentType: 'image/jpeg' });
  const url = await getDownloadURL(target);

  return { path, url, width: compressed.width, height: compressed.height };
}

/**
 * A photo sent in a chat.
 *
 * Smaller than a listing photo — it is shown in a bubble, not a
 * carousel — which keeps sending quick on campus wifi.
 */
export async function uploadMessagePhoto(uid: string, photo: PickedPhoto): Promise<ImageRef> {
  const compressed = await compressPhoto(photo, PROFILE_MAX_EDGE);

  const response = await fetch(compressed.uri);
  const blob = await response.blob();

  const path = storagePaths.messagePhoto(uid, `${Date.now()}.jpg`);
  const target = ref(storage, path);

  await uploadBytes(target, blob, { contentType: 'image/jpeg' });
  const url = await getDownloadURL(target);

  return { path, url, width: compressed.width, height: compressed.height };
}

/**
 * Crop a picked photo to a centred square, on request.
 *
 * The counterpart to not cropping automatically. Nothing is forced on
 * her, and a square is still one tap away for the shot that wants it —
 * a folded knit, a bag, a pair of shoes on the floor.
 *
 * Centred rather than a drag-to-position cropper. A gesture cropper is
 * a real piece of UI and this is a convenience; if people start asking
 * to choose WHICH square, that is the signal to build one.
 *
 * Returns the original untouched if it is already square.
 */
export async function cropToSquare(photo: PickedPhoto): Promise<PickedPhoto> {
  const side = Math.min(photo.width, photo.height);
  if (photo.width === photo.height) return photo;

  const result = await ImageManipulator.manipulateAsync(
    photo.uri,
    [
      {
        crop: {
          originX: Math.round((photo.width - side) / 2),
          originY: Math.round((photo.height - side) / 2),
          width: side,
          height: side,
        },
      },
    ],
    { compress: 1, format: ImageManipulator.SaveFormat.JPEG },
  );

  return { uri: result.uri, width: result.width, height: result.height };
}

/**
 * Her body photo for try-on.
 *
 * Returns the PATH, not a download URL. These objects are owner-read
 * only, so a URL would be useless to anybody else anyway — but asking
 * for one at all is the habit that eventually leaks one, and the
 * function reads the file server-side from this path.
 *
 * A fresh name every time: retaking must change the path, because the
 * try-on cache key uses it to know her body changed.
 */
export async function uploadTryOnBodyPhoto(uid: string, photo: PickedPhoto): Promise<string> {
  const compressed = await compressPhoto(photo, LISTING_MAX_EDGE);

  const response = await fetch(compressed.uri);
  const blob = await response.blob();

  const path = storagePaths.tryOnBodyPhoto(uid, `body-${Date.now()}.jpg`);
  await uploadBytes(ref(storage, path), blob, { contentType: 'image/jpeg' });
  return path;
}

/**
 * A try-on cutout, uploaded as-is.
 *
 * NO COMPRESSION AND NO FORMAT CHANGE. prepareFlatPhoto returns a
 * transparent PNG, and putting that through the JPEG compressor every
 * other photo uses flattens the transparency — to black on most
 * devices. The result would be a clean cutout rendered on a black
 * rectangle, and nobody would find out until they saw a try-on.
 *
 * It is already resized server-side, so there is nothing to shrink.
 */
export async function uploadFlatPhotoPng(
  uid: string,
  listingId: string,
  photo: PickedPhoto,
): Promise<ImageRef> {
  const response = await fetch(photo.uri);
  const blob = await response.blob();

  const path = storagePaths.listingPhoto(uid, listingId, `flat-${Date.now()}.png`);
  const target = ref(storage, path);
  await uploadBytes(target, blob, { contentType: 'image/png' });

  return {
    path,
    url: await getDownloadURL(target),
    width: photo.width,
    height: photo.height,
  };
}
