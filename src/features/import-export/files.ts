import * as DocumentPicker from 'expo-document-picker';
import * as Print from 'expo-print';
import { File, Paths } from 'expo-file-system';
import { readAsStringAsync } from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

/** Extensions we can read; anything else is refused before reading it. */
export const IMPORT_EXTENSIONS = ['.csv', '.tsv', '.txt', '.json'] as const;

/**
 * Lets the user pick a CSV/TSV/text file or a WordNest deck file (`.wordnest.json`) and returns
 * its name and text, or null if canceled. All file types are shown: Android often gives shared
 * `.json` / `.csv` files a generic type, which a type filter would grey out.
 */
export async function pickCsvFile(): Promise<{ name: string; text: string } | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: '*/*',
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || !result.assets?.[0]) return null;
  const asset = result.assets[0];
  const name = asset.name.toLowerCase();
  if (!IMPORT_EXTENSIONS.some((extension) => name.endsWith(extension))) {
    throw new UnsupportedFileError(asset.name);
  }
  return { name: asset.name, text: stripBom(await readPickedText(asset.uri)) };
}

const stripBom = (text: string) => (text.charCodeAt(0) === 0xfeff ? text.slice(1) : text);

/**
 * Reads a picked file as text. Some apps (e.g. chat apps) hand over `content://` files the new
 * File API can't open, so fall back to the legacy reader, then to fetch.
 */
async function readPickedText(uri: string): Promise<string> {
  const errors: string[] = [];
  try {
    return await new File(uri).text();
  } catch (error) {
    errors.push(String(error));
  }
  try {
    return await readAsStringAsync(uri);
  } catch (error) {
    errors.push(String(error));
  }
  try {
    const response = await fetch(uri);
    if (response.ok) return await response.text();
    errors.push(`fetch ${response.status}`);
  } catch (error) {
    errors.push(String(error));
  }
  throw new Error(errors.join(' | '));
}

export class UnsupportedFileError extends Error {
  constructor(public readonly fileName: string) {
    super(`Unsupported file: ${fileName}`);
  }
}

/** Writes text to a temporary file and opens the system share sheet. */
export async function shareTextFile(
  fileName: string,
  text: string,
  dialogTitle: string,
  type: { mimeType: string; UTI: string },
): Promise<void> {
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  file.writeSync(text);
  await Sharing.shareAsync(file.uri, { ...type, dialogTitle });
}

/** Writes the CSV to a temporary file and opens the system share sheet. */
export function shareCsvFile(fileName: string, csv: string, dialogTitle: string): Promise<void> {
  return shareTextFile(fileName, csv, dialogTitle, {
    mimeType: 'text/csv',
    UTI: 'public.comma-separated-values-text',
  });
}

/** Shares a `.wordnest.json` deck file. */
export function shareDeckFile(fileName: string, json: string, dialogTitle: string): Promise<void> {
  return shareTextFile(fileName, json, dialogTitle, {
    mimeType: 'application/json',
    UTI: 'public.json',
  });
}

/**
 * Renders the HTML to a PDF named `fileName` and opens the system share sheet. The PDF comes back
 * as base64 and is written into our own cache: in Expo Go the file expo-print saves lies outside
 * the app's allowed folders and can't be read or shared from there.
 */
export async function shareDeckPdf(fileName: string, html: string, dialogTitle: string) {
  const { uri, base64 } = await Print.printToFileAsync({ html, base64: true });
  let shareUri = uri;
  if (base64) {
    const target = new File(Paths.cache, fileName);
    if (target.exists) target.delete();
    target.create();
    target.writeSync(base64, { encoding: 'base64' });
    shareUri = target.uri;
  }
  await Sharing.shareAsync(shareUri, {
    mimeType: 'application/pdf',
    UTI: 'com.adobe.pdf',
    dialogTitle,
  });
}
