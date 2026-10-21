import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/** Width of the pictures embedded in PDFs (small: a deck can have hundreds). */
export const PDF_IMAGE_WIDTH = 360;

/**
 * A small JPEG `data:` URI of a card picture for the PDF (embedded, so it shows everywhere).
 * Null if the picture can't be read (e.g. deleted file).
 */
export async function pdfImageDataUri(uri: string): Promise<string | null> {
  try {
    const image = await ImageManipulator.manipulate(uri)
      .resize({ width: PDF_IMAGE_WIDTH })
      .renderAsync();
    const saved = await image.saveAsync({ compress: 0.6, format: SaveFormat.JPEG, base64: true });
    return saved.base64 ? `data:image/jpeg;base64,${saved.base64}` : null;
  } catch {
    return null;
  }
}
