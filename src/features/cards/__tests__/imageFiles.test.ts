import { CARD_IMAGE_MAX_WIDTH, findOrphanImages, targetWidth } from '../imageFiles';

describe('findOrphanImages', () => {
  it('returns files no card references', () => {
    expect(
      findOrphanImages(['a.jpg', 'b.jpg', 'c.jpg'], ['b.jpg', null, undefined, 'missing.jpg']),
    ).toEqual(['a.jpg', 'c.jpg']);
  });

  it('keeps everything when all files are referenced, and handles empty input', () => {
    expect(findOrphanImages(['a.jpg'], ['a.jpg'])).toEqual([]);
    expect(findOrphanImages([], ['a.jpg'])).toEqual([]);
  });
});

describe('targetWidth', () => {
  it('shrinks only pictures wider than the limit', () => {
    expect(targetWidth(4000)).toBe(CARD_IMAGE_MAX_WIDTH);
    expect(targetWidth(CARD_IMAGE_MAX_WIDTH + 1)).toBe(CARD_IMAGE_MAX_WIDTH);
    expect(targetWidth(CARD_IMAGE_MAX_WIDTH)).toBeNull();
    expect(targetWidth(640)).toBeNull();
  });
});
