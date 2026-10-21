#!/usr/bin/env node
/**
 * Builds the Google Play phone screenshots: each raw phone screenshot (assets/store/screenshots/raw)
 * is placed on a 1080×1920 (9:16) brand-gradient canvas with a caption.
 * Run: `node scripts/generate-store-screenshots.js` → assets/store/screenshots/*.png
 */
const fs = require('fs');
const path = require('path');
const { Resvg } = require('@resvg/resvg-js');

const ROOT = path.resolve(__dirname, '..');
const RAW = path.join(ROOT, 'assets', 'store', 'screenshots', 'raw');
const OUT = path.join(ROOT, 'assets', 'store', 'screenshots');
const BRAND = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'assets', 'brand', 'colors.json'), 'utf8'),
);
const FONT_FILES = [
  '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf',
  '/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf',
].filter((file) => fs.existsSync(file));

const CAPTIONS = {
  '01-flashcards': ['Flashcards that know', 'when you’ll forget'],
  '02-choice': ['Multiple choice', 'Pick the right translation'],
  '03-write': ['Write the word', 'Small typos are forgiven'],
  '04-listen': ['Listen and write', 'Pronunciation in the right language'],
  '05-match': ['Match pairs', 'Connect words and translations'],
  '06-summary': ['Know your weak words', 'Mistakes and next review, after every session'],
  '07-modes': ['5 ways to study', 'Choose a mode for each deck'],
  '08-new-deck': ['Any language pair', '12 languages · study both ways'],
};

const WIDTH = 1080;
const HEIGHT = 1920;

function pngSize(buffer) {
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function compose(name, raw) {
  const [title, subtitle] = CAPTIONS[name];
  const { width, height } = pngSize(raw);
  // The phone image fills the space under the caption.
  const shotHeight = 1500;
  const shotWidth = Math.round((width / height) * shotHeight);
  const x = (WIDTH - shotWidth) / 2;
  const y = 360;
  const radius = 36;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${BRAND.from}"/><stop offset="1" stop-color="${BRAND.to}"/>
      </linearGradient>
      <clipPath id="screen"><rect x="${x}" y="${y}" width="${shotWidth}" height="${shotHeight}" rx="${radius}"/></clipPath>
    </defs>
    <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#bg)"/>
    <text x="${WIDTH / 2}" y="170" text-anchor="middle" font-family="Noto Sans" font-weight="bold"
      font-size="72" fill="${BRAND.card}">${escape(title)}</text>
    <text x="${WIDTH / 2}" y="255" text-anchor="middle" font-family="Noto Sans" font-size="40"
      fill="${BRAND.card}" fill-opacity="0.88">${escape(subtitle)}</text>
    <rect x="${x - 12}" y="${y - 12}" width="${shotWidth + 24}" height="${shotHeight + 24}" rx="${radius + 12}"
      fill="#000000" fill-opacity="0.35"/>
    <image x="${x}" y="${y}" width="${shotWidth}" height="${shotHeight}" clip-path="url(#screen)"
      preserveAspectRatio="xMidYMid slice" href="data:image/png;base64,${raw.toString('base64')}"/>
  </svg>`;
}

for (const file of fs
  .readdirSync(RAW)
  .filter((f) => f.endsWith('.png'))
  .sort()) {
  const name = path.basename(file, '.png');
  if (!CAPTIONS[name]) {
    console.warn(`! no caption for ${file}, skipped`);
    continue;
  }
  const svg = compose(name, fs.readFileSync(path.join(RAW, file)));
  const png = new Resvg(svg, {
    font: { fontFiles: FONT_FILES, loadSystemFonts: false, defaultFontFamily: 'Noto Sans' },
  })
    .render()
    .asPng();
  fs.writeFileSync(path.join(OUT, file), png);
  console.log(
    `✓ assets/store/screenshots/${file} (${WIDTH}×${HEIGHT}, ${Math.round(png.length / 1024)} KB)`,
  );
}
