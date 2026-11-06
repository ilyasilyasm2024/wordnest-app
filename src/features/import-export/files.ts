import * as DocumentPicker from 'expo-document-picker';
import * as Print from 'expo-print';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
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

/** A file format we export: how the share sheet and the file system should label it. */
export type ExportType = { mimeType: string; UTI: string };

export const CSV_TYPE: ExportType = {
  mimeType: 'text/csv',
  UTI: 'public.comma-separated-values-text',
};
export const DECK_FILE_TYPE: ExportType = { mimeType: 'application/json', UTI: 'public.json' };
export const PDF_TYPE: ExportType = { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' };

/** What to do with an exported file: open the share sheet, or keep a copy on this phone. */
export type ExportAction = 'share' | 'save';

/** `save` result: kept in the chosen folder, or the user closed the folder picker. */
export type ExportResult = 'shared' | 'saved' | 'canceled';

/** A temporary file in our cache with this name (replaced if it exists). */
function cacheFile(fileName: string): File {
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  return file;
}

/**
 * Keeps a copy of `file` on the phone. Android: the user picks a folder (e.g. Downloads) and the
 * file is written there. iOS has no folder picker for this: the share sheet offers "Save to Files".
 */
export async function saveToDevice(
  file: File,
  type: ExportType,
  dialogTitle: string,
): Promise<ExportResult> {
  if (Platform.OS !== 'android') {
    await Sharing.shareAsync(file.uri, { ...type, dialogTitle });
    return 'shared';
  }
  let folder: Directory;
  try {
    folder = await Directory.pickDirectoryAsync();
  } catch (error) {
    if (/cancel/i.test(String(error))) return 'canceled';
    throw error;
  }
  folder.createFile(file.name, type.mimeType).writeSync(file.bytesSync());
  return 'saved';
}

/** Shares or saves a file we just wrote. */
async function deliver(
  file: File,
  type: ExportType,
  dialogTitle: string,
  action: ExportAction,
): Promise<ExportResult> {
  if (action === 'save') return saveToDevice(file, type, dialogTitle);
  await Sharing.shareAsync(file.uri, { ...type, dialogTitle });
  return 'shared';
}

/** Writes text to a temporary file, then opens the share sheet or saves it on the phone. */
export async function shareTextFile(
  fileName: string,
  text: string,
  dialogTitle: string,
  type: ExportType,
  action: ExportAction = 'share',
): Promise<ExportResult> {
  const file = cacheFile(fileName);
  file.writeSync(text);
  return deliver(file, type, dialogTitle, action);
}

/** The CSV as a file: shared or saved. */
export function shareCsvFile(
  fileName: string,
  csv: string,
  dialogTitle: string,
  action: ExportAction = 'share',
): Promise<ExportResult> {
  return shareTextFile(fileName, csv, dialogTitle, CSV_TYPE, action);
}

/** A `.wordnest.json` deck file: shared or saved. */
export function shareDeckFile(
  fileName: string,
  json: string,
  dialogTitle: string,
  action: ExportAction = 'share',
): Promise<ExportResult> {
  return shareTextFile(fileName, json, dialogTitle, DECK_FILE_TYPE, action);
}

/**
 * Renders the HTML to a PDF named `fileName`, then shares or saves it. The PDF comes back as
 * base64 and is written into our own cache: in Expo Go the file expo-print saves lies outside the
 * app's allowed folders and can't be read or shared from there.
 */
export async function shareDeckPdf(
  fileName: string,
  html: string,
  dialogTitle: string,
  action: ExportAction = 'share',
): Promise<ExportResult> {
  const { uri, base64 } = await Print.printToFileAsync({ html, base64: true });
  let file = new File(uri);
  if (base64) {
    file = cacheFile(fileName);
    file.writeSync(base64, { encoding: 'base64' });
  }
  return deliver(file, PDF_TYPE, dialogTitle, action);
}
