#!/usr/bin/env node
/**
 * Generates the WordNest logo and every app icon / splash image from one SVG design.
 * Run `npm run brand` after changing the design below; outputs go to assets/images and assets/brand.
 *
 * Logo: two stacked flashcards (the back one tilted) with a "W" and a small nest arc.
 */
const fs = require('fs');
const path = require('path');
const { Resvg } = require('@resvg/resvg-js');

// Brand colors (same values as src/theme/palette.ts: indigo600, violet600, amber400).
const BRAND = {
  from: '#4F46E5',
  to: '#7C3AED',
  accent: '#FBBF24',
  card: '#FFFFFF',
  darkBackground: '#1E1B4B',
};

const ROOT = path.resolve(__dirname, '..');
const IMAGES = path.join(ROOT, 'assets', 'images');
const BRAND_DIR = path.join(ROOT, 'assets', 'brand');
const STORE_DIR = path.join(ROOT, 'assets', 'store');

// Fonts for the store graphics (text). Only the store images need them.
const FONT_FILES = [
  '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf',
  '/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf',
].filter((file) => fs.existsSync(file));

const defs = `
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${BRAND.from}"/>
      <stop offset="1" stop-color="${BRAND.to}"/>
    </linearGradient>
    <linearGradient id="ink" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${BRAND.from}"/>
      <stop offset="1" stop-color="${BRAND.to}"/>
    </linearGradient>
    <mask id="cut">
      <g transform="rotate(6 512 540)">
        <rect x="252" y="220" width="520" height="640" rx="72" fill="white"/>
        ${letter('black')}
      </g>
    </mask>
  </defs>`;

/** The "W" and the nest arc, drawn as strokes (no font needed). */
function letter(color, accent = color) {
  return `
    <polyline points="352,380 432,640 512,470 592,640 672,380" fill="none" stroke="${color}"
      stroke-width="64" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M 372 735 Q 512 805 652 735" fill="none" stroke="${accent}" stroke-width="30"
      stroke-linecap="round"/>`;
}

/** The two cards with the letter, in the 1024×1024 design space. */
const cards = `
  <g transform="rotate(-10 512 512) translate(-70 -40)">
    <rect x="252" y="220" width="520" height="640" rx="72" fill="${BRAND.card}" fill-opacity="0.35"/>
  </g>
  <g transform="rotate(6 512 540)">
    <rect x="252" y="220" width="520" height="640" rx="72" fill="${BRAND.card}"/>
    ${letter('url(#ink)', BRAND.accent)}
  </g>`;

const svg = (body, size = 1024) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">${defs}${body}</svg>`;

/** Content scaled around the center (adaptive icons keep art inside the middle ~66%). */
const scaled = (body, scale) =>
  `<g transform="translate(512 512) scale(${scale}) translate(-512 -512)">${body}</g>`;

const designs = {
  // Full icon (iOS, Android legacy, stores): gradient background + cards.
  'icon.png': svg(`<rect width="1024" height="1024" fill="url(#bg)"/>${scaled(cards, 0.92)}`),
  // Android adaptive icon layers.
  'android-icon-background.png': svg(`<rect width="1024" height="1024" fill="url(#bg)"/>`),
  'android-icon-foreground.png': svg(scaled(cards, 0.62)),
  'android-icon-monochrome.png': svg(
    scaled(`<rect width="1024" height="1024" fill="white" mask="url(#cut)"/>`, 0.62),
  ),
  // Splash: cards on transparent; the background color comes from app.json.
  'splash-icon.png': svg(scaled(cards, 1)),
  'favicon.png': [
    svg(`<rect width="1024" height="1024" rx="220" fill="url(#bg)"/>${scaled(cards, 0.9)}`),
    48,
  ],
};

function render(source, width) {
  return new Resvg(source, {
    fitTo: { mode: 'width', value: width },
    font: { fontFiles: FONT_FILES, loadSystemFonts: false, defaultFontFamily: 'Noto Sans' },
  })
    .render()
    .asPng();
}

/** Google Play feature graphic (1024×500): gradient, logo, name and tagline. */
const featureGraphic = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="500" viewBox="0 0 1024 500">
  ${defs}
  <rect width="1024" height="500" fill="url(#bg)"/>
  <g transform="translate(40 30) scale(0.42)">${cards}</g>
  <text x="430" y="230" font-family="Noto Sans" font-weight="bold" font-size="84" fill="${BRAND.card}">WordNest</text>
  <text x="434" y="288" font-family="Noto Sans" font-size="30" fill="${BRAND.card}" fill-opacity="0.9">Learn words that stay with you.</text>
  <text x="434" y="342" font-family="Noto Sans" font-size="22" fill="${BRAND.accent}">Flashcards · Quiz · Write · Listen · Match</text>
</svg>`;

fs.mkdirSync(BRAND_DIR, { recursive: true });
for (const [file, design] of Object.entries(designs)) {
  const [source, width] = Array.isArray(design) ? design : [design, 1024];
  fs.writeFileSync(path.join(IMAGES, file), render(source, width));
  fs.writeFileSync(path.join(BRAND_DIR, file.replace('.png', '.svg')), source);
  console.log(`✓ assets/images/${file} (${width}px)`);
}
fs.writeFileSync(path.join(BRAND_DIR, 'colors.json'), JSON.stringify(BRAND, null, 2) + '\n');

// Store listing graphics.
fs.mkdirSync(STORE_DIR, { recursive: true });
fs.writeFileSync(path.join(STORE_DIR, 'play-icon-512.png'), render(designs['icon.png'], 512));
console.log('✓ assets/store/play-icon-512.png (512px)');
if (FONT_FILES.length > 0) {
  fs.writeFileSync(path.join(STORE_DIR, 'feature-graphic.png'), render(featureGraphic, 1024));
  fs.writeFileSync(path.join(STORE_DIR, 'feature-graphic.svg'), featureGraphic);
  console.log('✓ assets/store/feature-graphic.png (1024×500)');
} else {
  console.warn('! Noto Sans not found: skipped assets/store/feature-graphic.png');
}
