/** Pure helpers for card pictures (no file system access). */

export const CARD_IMAGES_DIR = 'card-images';
export const CARD_IMAGE_MAX_WIDTH = 1024;
export const CARD_IMAGE_QUALITY = 0.7;

/** Files in the images folder that no card references any more. */
export function findOrphanImages(
  fileUris: readonly string[],
  referencedUris: readonly (string | null | undefined)[],
): string[] {
  const referenced = new Set(referencedUris.filter((uri): uri is string => !!uri));
  return fileUris.filter((uri) => !referenced.has(uri));
}

/** New width when the picture is wider than the limit, otherwise null (keep as is). */
export function targetWidth(width: number): number | null {
  return width > CARD_IMAGE_MAX_WIDTH ? CARD_IMAGE_MAX_WIDTH : null;
}
