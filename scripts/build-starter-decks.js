#!/usr/bin/env node
/**
 * Builds the A1 starter decks from the WordNest Studio dictionary and picture gallery.
 *
 *   node scripts/build-starter-decks.js [--dict ../wordnest-studio/curriculum/en] [--gallery assets/gallery] [--skip-images]
 *
 * --skip-images keeps assets/starter/ as it is (only the words changed: much faster).
 *
 * Reads <dict>/A1.csv (term, head, image, topic, de, fr, ar, notes) and <dict>/topics.csv, and the
 * gallery PNGs (file name = picture id). Writes:
 *   src/features/starter/data/en-a1.json   one deck per topic, in the dictionary's order
 *   assets/starter/<id>.webp               the pictures, 192 px WebP (ffmpeg)
 *   src/features/starter/images.ts         picture id → require() (Metro bundles only these)
 */
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const Papa = require('papaparse');

const ROOT = path.join(__dirname, '..');
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const DICT = path.resolve(
  arg('dict', path.join(ROOT, '..', 'wordnest-studio', 'curriculum', 'en')),
);
const GALLERY = path.resolve(arg('gallery', path.join(ROOT, 'assets', 'gallery')));
const OUT_IMAGES = path.join(ROOT, 'assets', 'starter');
const OUT_JSON = path.join(ROOT, 'src', 'features', 'starter', 'data', 'en-a1.json');
const OUT_MAP = path.join(ROOT, 'src', 'features', 'starter', 'images.ts');
const SIZE = 192;

/** English topic names (topics.csv has de / fr / ar). */
const TOPIC_EN = {
  greetings: 'Greetings',
  people: 'People & family',
  numbers: 'Numbers',
  time: 'Time & calendar',
  food: 'Food & drink',
  travel: 'Travel & transport',
  city: 'City & places',
  home: 'Home',
  body: 'Body & health',
  clothes: 'Clothes & colours',
  shopping: 'Shopping & money',
  school: 'School & learning',
  work: 'Work & jobs',
  freetime: 'Free time, sport & culture',
  nature: 'Nature, weather & animals',
  tech: 'Technology & media',
  feelings: 'Feelings',
  describing: 'Describing',
  actions: 'Everyday verbs',
  smallwords: 'Small words',
};

const readCsv = (file) =>
  Papa.parse(fs.readFileSync(file, 'utf8'), { header: true, skipEmptyLines: true }).data;

/** Same rule as the studio (tools/curriculum.mjs): the `image` column, else the word as a file name. */
const imageId = (w) =>
  w.image ||
  w.term
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[()]/g, ' ')
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '');

/** "second (time)" → term "second", note "time" (the label only tells homonyms apart). */
function splitLabel(term) {
  const m = term.match(/^(.*?)\s*\(([^)]+)\)$/);
  return m ? { term: m[1], label: m[2] } : { term, label: null };
}

const words = readCsv(path.join(DICT, 'A1.csv'));
const topics = readCsv(path.join(DICT, 'topics.csv'));
const missing = words.filter((w) => !w.fr || !w.ar || !w.de).map((w) => w.term);
if (missing.length)
  throw new Error(`Missing French/Arabic/German translations: ${missing.join(', ')}`);
const SKIP_IMAGES = process.argv.includes('--skip-images');

if (!SKIP_IMAGES) fs.rmSync(OUT_IMAGES, { recursive: true, force: true });
fs.mkdirSync(OUT_IMAGES, { recursive: true });
const used = new Set();

const decks = topics.map((topic) => {
  const name = TOPIC_EN[topic.id];
  if (!name) throw new Error(`No English name for topic ${topic.id}`);
  const cards = words
    .filter((w) => w.topic === topic.id)
    .map((w) => {
      const { term, label } = splitLabel(w.term);
      const id = imageId(w);
      const hasImage = fs.existsSync(path.join(GALLERY, `${id}.png`));
      if (hasImage) used.add(id);
      return {
        term,
        ar: w.ar,
        de: w.de,
        fr: w.fr,
        tags: [topic.id],
        ...(label ? { notes: label } : {}),
        ...(hasImage ? { image: id } : {}),
      };
    });
  return {
    id: `en-a1-${topic.id}`,
    version: 1,
    sourceLang: 'en',
    translations: ['ar', 'fr', 'de'],
    level: 'A1',
    title: {
      en: `English A1 · ${name}`,
      fr: `Anglais A1 · ${topic.fr}`,
      ar: `الإنجليزية A1 · ${topic.ar}`,
    },
    description: {
      en: 'Official A1 words, with pictures.',
      fr: 'Mots officiels du niveau A1, avec images.',
      ar: 'كلمات المستوى A1 الرسمية، مع صور.',
    },
    cards,
  };
});

for (const id of SKIP_IMAGES ? [] : [...used].sort()) {
  execFileSync('ffmpeg', [
    '-loglevel',
    'error',
    '-y',
    '-i',
    path.join(GALLERY, `${id}.png`),
    '-vf',
    `scale=${SIZE}:${SIZE}:flags=lanczos`,
    '-c:v',
    'libwebp',
    '-quality',
    '82',
    '-compression_level',
    '6',
    path.join(OUT_IMAGES, `${id}.webp`),
  ]);
}

fs.writeFileSync(OUT_JSON, `${JSON.stringify(decks, null, 2)}\n`);
const lines = [...used]
  .sort()
  .map((id) => `  ${JSON.stringify(id)}: require('../../../assets/starter/${id}.webp'),`);
fs.writeFileSync(
  OUT_MAP,
  [
    '// Generated by scripts/build-starter-decks.js: do not edit.',
    '// Pictures of the A1 starter decks (Microsoft Fluent Emoji 3D, MIT: assets/starter/LICENSE-fluent-emoji.txt).',
    'export const STARTER_IMAGES: Record<string, number> = {',
    ...lines,
    '};',
    '',
  ].join('\n'),
);
fs.copyFileSync(
  path.join(GALLERY, 'LICENSE-fluent-emoji.txt'),
  path.join(OUT_IMAGES, 'LICENSE-fluent-emoji.txt'),
);

const cards = decks.reduce((n, d) => n + d.cards.length, 0);
const bytes = fs
  .readdirSync(OUT_IMAGES)
  .reduce((n, f) => n + fs.statSync(path.join(OUT_IMAGES, f)).size, 0);
console.log(
  `${decks.length} decks, ${cards} cards, ${used.size} pictures (${(bytes / 1e6).toFixed(1)} MB)`,
);
