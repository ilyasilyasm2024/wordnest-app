import * as FileSystem from 'expo-file-system';
import { ImageManipulator } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { cleanupOrphanImages, deleteCardImage, pickCardImage } from '../images';

const files = (FileSystem as unknown as { __files: Set<string> }).__files;
const picker = jest.mocked(ImagePicker);
const manipulator = jest.mocked(ImageManipulator);

const asset = (width: number) => ({ uri: 'file:///picker/tmp.jpg', width, height: 600 });

beforeEach(() => {
  files.clear();
  jest.clearAllMocks();
});

describe('pickCardImage', () => {
  it('returns canceled when the user backs out, without copying anything', async () => {
    expect(await pickCardImage('library')).toEqual({ status: 'canceled' });
    expect(files.size).toBe(0);
  });

  it('asks camera permission for photos and reports a refusal', async () => {
    picker.requestCameraPermissionsAsync.mockResolvedValueOnce({ granted: false } as never);
    expect(await pickCardImage('camera')).toEqual({ status: 'denied' });
    expect(picker.launchCameraAsync).not.toHaveBeenCalled();
  });

  it('does not ask camera permission for the gallery', async () => {
    await pickCardImage('library');
    expect(picker.requestCameraPermissionsAsync).not.toHaveBeenCalled();
    expect(picker.launchImageLibraryAsync).toHaveBeenCalled();
  });

  it('shrinks wide pictures and stores a JPEG copy in the documents folder', async () => {
    picker.launchImageLibraryAsync.mockResolvedValueOnce({
      canceled: false,
      assets: [asset(3000)],
    } as never);
    const result = await pickCardImage('library');

    expect(result.status).toBe('picked');
    const uri = (result as { uri: string }).uri;
    expect(uri).toMatch(/^file:\/\/\/document\/card-images\/[0-9a-f-]{36}\.jpg$/);
    expect(files.has(uri)).toBe(true);
    const context = manipulator.manipulate.mock.results[0].value;
    expect(context.resize).toHaveBeenCalledWith({ width: 1024 });
  });

  it('keeps the size of small pictures', async () => {
    picker.launchCameraAsync.mockResolvedValueOnce({
      canceled: false,
      assets: [asset(800)],
    } as never);
    await pickCardImage('camera');
    const context = manipulator.manipulate.mock.results[0].value;
    expect(context.resize).not.toHaveBeenCalled();
  });
});

describe('deleting and cleaning up', () => {
  it('deletes a picture and ignores missing or empty URIs', () => {
    files.add('file:///document/card-images/a.jpg');
    deleteCardImage('file:///document/card-images/a.jpg');
    expect(files.size).toBe(0);
    expect(() => deleteCardImage('file:///document/card-images/gone.jpg')).not.toThrow();
    expect(() => deleteCardImage(null)).not.toThrow();
  });

  it('removes only unreferenced pictures', () => {
    for (const name of ['keep', 'orphan1', 'orphan2'])
      files.add(`file:///document/card-images/${name}.jpg`);
    const removed = cleanupOrphanImages(['file:///document/card-images/keep.jpg', null]);
    expect(removed).toBe(2);
    expect([...files]).toEqual(['file:///document/card-images/keep.jpg']);
  });
});
