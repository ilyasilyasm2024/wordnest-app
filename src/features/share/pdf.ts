/**
 * A deck as a printable, shareable PDF page (pure: returns HTML for expo-print). Branded with the
 * app logo and colors, one word per row, with a "Made with WordNest" footer.
 */
import type { ExportCard } from '@/features/import-export/csv';
import { PLAY_STORE_URL } from '@/lib/links';
import { palette } from '@/theme/palette';

export { PLAY_STORE_URL };

export type PdfLabels = {
  tagline: string;
  /** e.g. "English → French · 24 words" */
  subtitle: string;
  term: string;
  translation: string;
  example: string;
  madeWith: string;
  getApp: string;
  /** e.g. "Exported on 16 Oct 2026" */
  exported: string;
};

export type PdfDeck = { name: string; description: string | null };

/** A word for the PDF, with its picture as a small `data:` URI when it has one. */
export type PdfCard = ExportCard & { image?: string | null };

const escape = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const c = palette;

/** Accent colors cycled over the word cards (from the deck colors). */
const ACCENTS = [c.indigo600, c.violet500, c.pink500, c.orange500, c.emerald500, c.cyan500];

const STYLE = `
@page { size: A4; margin: 14mm 12mm 16mm; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; font-family: -apple-system, Roboto, 'Noto Sans', 'Noto Naskh Arabic', 'Segoe UI', sans-serif; color: ${c.gray900}; }
.content { padding: 4mm 3mm 0; }

.hero { position: relative; overflow: hidden; border-radius: 22px; padding: 26px 26px 24px; color: ${c.white};
  background: linear-gradient(135deg, ${c.indigo600} 0%, ${c.violet500} 100%); }
.bubble { position: absolute; border-radius: 50%; background: ${c.white}; opacity: 0.1; }
.b1 { width: 180px; height: 180px; right: -50px; top: -70px; }
.b2 { width: 90px; height: 90px; right: 90px; bottom: -40px; opacity: 0.08; }
.b3 { width: 40px; height: 40px; right: 40px; bottom: 26px; opacity: 0.14; }
.hero-row { position: relative; display: flex; align-items: center; gap: 18px; }
.logo { width: 68px; height: 68px; border-radius: 16px; border: 3px solid ${c.white}; }
.brand { font-size: 11px; letter-spacing: 2px; text-transform: uppercase; font-weight: 800; color: ${c.indigo200}; }
h1 { margin: 4px 0 0; font-size: 30px; line-height: 1.15; }
.pills { position: relative; margin-top: 16px; display: flex; flex-wrap: wrap; gap: 8px; }
.pill { background: ${c.white}; color: ${c.indigo600}; border-radius: 999px; padding: 4px 12px; font-size: 12px; font-weight: 700; }
.pill.soft { background: ${c.indigo950}; color: ${c.indigo200}; }
.description { margin: 16px 6px 0; font-size: 13px; color: ${c.gray600}; }

.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 18px; }
.card { position: relative; break-inside: avoid; page-break-inside: avoid; background: ${c.white};
  border: 1px solid ${c.gray200}; border-radius: 14px; padding: 12px 14px 12px 18px; overflow: hidden; }
.card::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 6px; background: var(--accent); }
.card-body { display: flex; gap: 10px; align-items: flex-start; }
.texts { flex: 1; min-width: 0; }
.pic { width: 72px; height: 72px; flex: none; object-fit: contain; background: ${c.white};
  border: 1px solid ${c.gray200}; border-radius: 10px; padding: 3px; }
.num { position: absolute; top: 10px; right: 10px; min-width: 22px; height: 22px; padding: 0 6px; border-radius: 11px;
  background: ${c.gray100}; color: ${c.gray500}; font-size: 10px; font-weight: 700; line-height: 22px; text-align: center; }
.term { font-size: 17px; font-weight: 800; padding-right: 30px; text-align: left; }
.phonetic { color: ${c.gray500}; font-size: 11px; margin-top: 1px; text-align: left; }
.translation { margin-top: 6px; font-size: 15px; font-weight: 700; color: var(--accent); text-align: left; }
.example { margin-top: 8px; padding: 6px 9px; border-radius: 8px; background: ${c.gray50}; border-left: 3px solid ${c.gray200}; }
.example div { text-align: left; }
.ex { font-size: 12px; font-style: italic; color: ${c.gray700}; }
.ex-tr { font-size: 11px; color: ${c.gray500}; margin-top: 2px; }
.tags { margin-top: 6px; }
.tag { display: inline-block; background: ${c.indigo50}; color: ${c.indigo600}; border-radius: 999px; padding: 1px 8px; font-size: 10px; margin: 2px 4px 0 0; }

.footer { break-inside: avoid; page-break-inside: avoid; margin-top: 22px; display: flex; align-items: center; gap: 14px;
  padding: 16px 18px; border-radius: 18px; border: 2px dashed ${c.indigo300};
  background: linear-gradient(135deg, ${c.indigo50} 0%, ${c.white} 100%); }
.footer img { width: 42px; height: 42px; border-radius: 11px; }
.made { font-weight: 800; color: ${c.indigo950}; font-size: 15px; }
.get { color: ${c.gray600}; font-size: 12px; margin-top: 2px; }
.get a { color: ${c.indigo600}; font-weight: 700; text-decoration: none; }
.stamp { margin-left: auto; text-align: right; color: ${c.gray400}; font-size: 10px; }
`;

const cardHtml = (card: PdfCard, index: number) => {
  const accent = ACCENTS[index % ACCENTS.length];
  const example =
    card.example || card.exampleTranslation
      ? `<div class="example">${card.example ? `<div class="ex" dir="auto">${escape(card.example)}</div>` : ''}${
          card.exampleTranslation
            ? `<div class="ex-tr" dir="auto">${escape(card.exampleTranslation)}</div>`
            : ''
        }</div>`
      : '';
  const tags = card.tags.length
    ? `<div class="tags">${card.tags.map((tag) => `<span class="tag">#${escape(tag)}</span>`).join('')}</div>`
    : '';
  const picture =
    card.image && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(card.image)
      ? `<img class="pic" src="${card.image}" alt="">`
      : '';
  return `<div class="card" style="--accent: ${accent}">
<span class="num">${index + 1}</span>
<div class="card-body">${picture}<div class="texts">
<div class="term" dir="auto">${escape(card.term)}</div>${
    card.transcription ? `<div class="phonetic" dir="auto">${escape(card.transcription)}</div>` : ''
  }
<div class="translation" dir="auto">${escape(card.translation)}</div></div></div>${example}${tags}
</div>`;
};

export function deckPdfHtml(
  deck: PdfDeck,
  cards: readonly PdfCard[],
  labels: PdfLabels,
  logo: string,
): string {
  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(deck.name)} · WordNest</title><style>${STYLE}</style></head>
<body>
<div class="content">
<div class="hero">
  <span class="bubble b1"></span><span class="bubble b2"></span><span class="bubble b3"></span>
  <div class="hero-row">
    <img class="logo" src="${logo}" alt="WordNest">
    <div>
      <div class="brand">WordNest · ${escape(labels.tagline)}</div>
      <h1 dir="auto">${escape(deck.name)}</h1>
    </div>
  </div>
  <div class="pills">
    <span class="pill">${escape(labels.subtitle)}</span>
    <span class="pill soft">${escape(labels.exported)}</span>
  </div>
</div>
${deck.description ? `<p class="description" dir="auto">${escape(deck.description)}</p>` : ''}
<div class="grid">
${cards.map(cardHtml).join('\n')}
</div>
<div class="footer">
  <img src="${logo}" alt="">
  <div>
    <div class="made">${escape(labels.madeWith)}</div>
    <div class="get">${escape(labels.getApp)} <a href="${PLAY_STORE_URL}">Google Play</a></div>
  </div>
</div>
</div>
</body></html>`;
}
