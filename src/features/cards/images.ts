import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { newId } from '@/lib/id';

import { CARD_IMAGE_QUALITY, CARD_IMAGES_DIR, findOrphanImages, targetWidth } from './imageFiles';

export type ImageSource = 'camera' | 'library';
export type PickResult = { status: 'picked'; uri: string } | { status: 'canceled' | 'denied' };

function imagesDirectory(): Directory {
  const directory = new Directory(Paths.document, CARD_IMAGES_DIR);
  directory.create({ idempotent: true, intermediates: true });
  return directory;
}

/**
 * Lets the user take or choose a picture, shrinks it (max 1024 px wide, JPEG) and stores it in the
 * app's documents, so it survives the picker's temporary files being cleaned up.
 */
export async function pickCardImage(source: ImageSource): Promise<PickResult> {
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return { status: 'denied' };
  }
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    allowsEditing: true,
    quality: 1,
  };
  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets?.[0]) return { status: 'canceled' };

  const asset = result.assets[0];
  const context = ImageManipulator.manipulate(asset.uri);
  const width = targetWidth(asset.width);
  if (width) context.resize({ width });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ compress: CARD_IMAGE_QUALITY, format: SaveFormat.JPEG });

  const destination = new File(imagesDirectory(), `${newId()}.jpg`);
  await new File(saved.uri).copy(destination);
  return { status: 'picked', uri: destination.uri };
}

/** Copies a local picture (e.g. a bundled asset) into the card pictures folder; returns its URI. */
export async function copyIntoCardImages(uri: string, extension: string): Promise<string> {
  const destination = new File(imagesDirectory(), `${newId()}.${extension}`);
  await new File(uri).copy(destination);
  return destination.uri;
}

/** Deletes a stored card picture (ignores missing files). */
export function deleteCardImage(uri: string | null | undefined): void {
  if (!uri) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Already gone or not ours: nothing to clean.
  }
}

/** Removes pictures no card references (replaced/removed images, interrupted edits). */
export function cleanupOrphanImages(referencedUris: readonly (string | null)[]): number {
  const files = imagesDirectory()
    .list()
    .filter((entry): entry is File => entry instanceof File)
    .map((file) => file.uri);
  const orphans = findOrphanImages(files, referencedUris);
  orphans.forEach(deleteCardImage);
  return orphans.length;
}

/** Google Images results for a word (shown inside the app; the user taps one to use it). */
export function googleImagesUrl(term: string): string {
  return `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(term.trim())}`;
}

/**
 * Stores a picture chosen on the web (an https URL or a `data:image/…;base64,…` URI): downloads
 * it, shrinks it like the other card pictures and keeps it in the app's documents.
 */
export async function saveCardImageFromUrl(url: string): Promise<string> {
  const cache = new Directory(Paths.cache, 'web-images');
  cache.create({ idempotent: true, intermediates: true });
  let source: File;
  const data = url.match(/^data:image\/[a-z+]+;base64,(.+)$/i);
  if (data) {
    source = new File(cache, `${newId()}.img`);
    source.create();
    source.writeSync(data[1], { encoding: 'base64' });
  } else if (/^https?:\/\//i.test(url)) {
    source = await File.downloadFileAsync(url, new File(cache, `${newId()}.img`));
  } else {
    throw new Error('Unsupported picture address');
  }

  const context = ImageManipulator.manipulate(source.uri);
  const image = await context.renderAsync();
  const width = targetWidth(image.width ?? 0);
  const resized = width
    ? await ImageManipulator.manipulate(source.uri).resize({ width }).renderAsync()
    : image;
  const saved = await resized.saveAsync({ compress: CARD_IMAGE_QUALITY, format: SaveFormat.JPEG });
  const destination = new File(imagesDirectory(), `${newId()}.jpg`);
  await new File(saved.uri).copy(destination);
  try {
    source.delete();
  } catch {
    // Cache file already gone.
  }
  return destination.uri;
}
