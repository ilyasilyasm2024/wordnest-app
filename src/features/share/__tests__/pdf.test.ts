import { deckPdfHtml, PLAY_STORE_URL, type PdfLabels } from '../pdf';
import { PDF_LOGO } from '../pdfLogo';

const labels: PdfLabels = {
  tagline: 'Learn words that stay with you.',
  subtitle: 'English → Arabic · 2 words',
  term: 'Word',
  translation: 'Translation',
  example: 'Example',
  madeWith: 'Made with WordNest',
  getApp: 'Free on',
  exported: 'Exported on 16/10/2026',
};
const card = (
  term: string,
  translation: string,
  extra: Partial<Parameters<typeof deckPdfHtml>[1][number]> = {},
) => ({
  term,
  translation,
  transcription: null,
  example: null,
  exampleTranslation: null,
  notes: null,
  tags: [],
  ...extra,
});

describe('deck PDF', () => {
  it('has the logo, deck name, subtitle, one row per word in order, and the WordNest footer', () => {
    const html = deckPdfHtml(
      { name: 'Kitchen', description: 'At home' },
      [card('knife', 'سكين', { transcription: '/naɪf/', tags: ['tools'] }), card('cup', 'كوب')],
      labels,
      PDF_LOGO,
    );
    expect(PDF_LOGO).toMatch(/^data:image\/png;base64,/);
    expect(html).toContain(`src="${PDF_LOGO}"`);
    expect(html).toContain('<h1 dir="auto">Kitchen</h1>');
    expect(html).toContain('English → Arabic · 2 words');
    expect(html).toContain('At home');
    expect(html.indexOf('knife')).toBeLessThan(html.indexOf('cup'));
    expect(html.match(/class="card"/g)).toHaveLength(2); // one card per word
    expect(html).toContain('/naɪf/');
    expect(html).toContain('#tools');
    expect(html).toContain('Made with WordNest');
    expect(html).toContain(PLAY_STORE_URL);
  });

  it('shows an example block only on words that have one, with accent colors cycling', () => {
    const html = deckPdfHtml(
      { name: 'D', description: null },
      [card('a', 'b', { example: 'An a.', exampleTranslation: 'Un a.' }), card('c', 'd')],
      labels,
      PDF_LOGO,
    );
    expect(html.match(/class="example"/g)).toHaveLength(1);
    expect(html).toContain('An a.');
    expect(html).toContain('Un a.');
    const accents = [...html.matchAll(/--accent: ([^"]+)"/g)].map((m) => m[1]);
    expect(accents).toHaveLength(2);
    expect(accents[0]).not.toBe(accents[1]);
  });

  it('escapes user text (no HTML injection) and lets each text pick its direction', () => {
    const html = deckPdfHtml(
      { name: '<b>Deck</b> & "co"', description: null },
      [card('<script>x</script>', "l'eau")],
      labels,
      PDF_LOGO,
    );
    expect(html).not.toContain('<script>x');
    expect(html).toContain('&lt;b&gt;Deck&lt;/b&gt; &amp; &quot;co&quot;');
    expect(html).toContain('l&apos;eau');
    expect(html).toContain('class="translation" dir="auto"');
  });

  it("shows the word's picture when it has one (embedded data URIs only)", () => {
    const html = deckPdfHtml(
      { name: 'D', description: null },
      [
        { ...card('apple', 'pomme'), image: 'data:image/jpeg;base64,QUJD' },
        { ...card('pear', 'poire'), image: null },
        { ...card('evil', 'x'), image: 'javascript:alert(1)' },
      ],
      labels,
      PDF_LOGO,
    );
    expect(html.match(/class="pic"/g)).toHaveLength(1);
    expect(html).toContain('<img class="pic" src="data:image/jpeg;base64,QUJD" alt="">');
    expect(html).not.toContain('javascript:');
  });
});
