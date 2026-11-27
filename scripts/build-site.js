/**
 * Builds the WordNest landing page (static HTML for GitHub Pages) in docs/site/:
 * index.html (English), fr/, de/ and ar/ (right-to-left).
 * Edit the texts below, then run `npm run site`.
 */
const fs = require('fs');
const path = require('path');

/** Public address of the site (canonical / social previews). Change it if you host elsewhere. */
const BASE = 'https://ilyasilyasm2024.github.io/wordnest/';
const PLAY = 'https://play.google.com/store/apps/details?id=com.ilyasqb.wordnest';
const PRIVACY = 'https://ilyasilyasm2024.github.io/wordnest-privacy/';
const DELETE = 'https://ilyasilyasm2024.github.io/wordnest-privacy/delete-account.html';
const CONTACT = 'ilyas.qb.dev@gmail.com';
/** YouTube ids of the explainer video in each language. */
const VIDEOS = { en: 'M71k04ohaAQ', fr: 'CK3e4udOOCQ', de: 'SvLorV7KkRQ', ar: 'rG4x2dsafrI' };
const VIDEO_NAMES = { en: 'English', fr: 'Français', de: 'Deutsch', ar: 'عربي' };
const OUT = path.join(__dirname, '..', 'docs', 'site');

const ICONS = {
  image:
    '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
  modes:
    '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/>',
  boxes: '<path d="M3 7h18v13H3z"/><path d="M3 7l3-4h12l3 4"/><path d="M9 12h6"/>',
  flame: '<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 3 3 5 1-3 1-6 1-9z"/>',
  badge: '<circle cx="12" cy="9" r="6"/><path d="m8.5 14-1.5 7 5-3 5 3-1.5-7"/>',
  sparkles:
    '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  cloud: '<path d="M7 18a5 5 0 1 1 1-9.9A6 6 0 0 1 19.5 10 4 4 0 0 1 18 18z"/>',
  share:
    '<path d="M12 3v12"/><path d="m7 8 5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',
  bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4z"/><path d="M10 21a2 2 0 0 0 4 0"/>',
};

const LOCALES = {
  en: {
    dir: 'ltr',
    path: '',
    label: 'EN',
    title: 'WordNest — learn words that stay with you',
    description:
      'Free vocabulary flashcards for any language: pictures, examples, five study modes, Leitner boxes and daily streaks. Works offline.',
    nav: { features: 'Features', screens: 'Screenshots', faq: 'FAQ' },
    cta: 'Get it on Google Play',
    eyebrow: 'Free · Android · No account needed',
    h1: 'Learn words that <span>stay with you</span>',
    lead: 'WordNest is a friendly flashcard app for any language pair. Add pictures and examples, practise five ways, and let spaced repetition bring every word back right before you forget it.',
    watch: 'Watch the video',
    trust: ['Works offline', 'Any language pair', 'English · Français · العربية'],
    howTitle: 'How it works',
    how: [
      [
        'Make a deck',
        'Pick a starter deck or create your own — English → French, German → Arabic, anything.',
      ],
      [
        'Study a few minutes',
        'Flip cards, choose, write or listen. Set a daily goal that fits your day.',
      ],
      [
        'Remember for good',
        'WordNest schedules each word so it comes back exactly when you need it.',
      ],
    ],
    featuresTitle: 'Everything you need to remember words',
    features: [
      [
        'image',
        'Pictures & examples',
        'Add a photo, a picture from the web, an example sentence and pronunciation to every word.',
      ],
      [
        'modes',
        'Five ways to practise',
        'Flashcards, multiple choice, writing, listening and matching.',
      ],
      [
        'boxes',
        'Smart spacing or Leitner boxes',
        'Adaptive scheduling, or seven classic Leitner boxes with your own intervals.',
      ],
      [
        'flame',
        'Goals & streaks',
        'A daily goal, a streak to keep and clear stats of your progress.',
      ],
      [
        'badge',
        'Difficult words',
        'Hard words get a badge and a friendly review, without breaking your schedule.',
      ],
      [
        'sparkles',
        'AI helper',
        'Translations, examples and whole decks with your own free Google Gemini key.',
      ],
      [
        'cloud',
        'Offline first, sync if you want',
        'Everything stays on your phone. Sign in only to back up and sync.',
      ],
      [
        'share',
        'Share & print',
        'Send a deck to a friend, export CSV, or share a beautiful PDF with pictures.',
      ],
      ['bell', 'Reminders', 'A daily reminder and word notifications from your favourite decks.'],
    ],
    screensTitle: 'A closer look',
    screens: [
      ['home', 'Your decks and daily goal'],
      ['flashcard', 'Flashcards with pictures'],
      ['choice', 'Multiple choice'],
      ['review', 'Know what to review'],
      ['stats', 'Streaks and progress'],
      ['leitner', 'Leitner boxes'],
      ['deck', 'Tags, search and AI'],
    ],
    videoTitle: 'Meet Nesty',
    videoText: 'A 45-second tour of WordNest.',
    video: 'en',
    alsoIn: 'Also in',
    playVideo: 'Play the video',
    pdfTitle: 'Share decks as a beautiful PDF',
    pdfText:
      'Every word with its picture, translation, example and tags — ready to print for class or to send to a friend.',
    faqTitle: 'Questions',
    faq: [
      ['Is WordNest free?', 'Yes. WordNest is free and you can use everything without an account.'],
      [
        'Does it work offline?',
        'Yes. Your decks and progress are stored on your phone. An account is optional, only to back up and sync between phones.',
      ],
      [
        'Which languages can I learn?',
        'Any pair: you create the decks. The app itself is in English, French and Arabic.',
      ],
      [
        'How does the AI work?',
        'It is optional. You add your own free Google Gemini key; it stays on your phone and is only sent to Google.',
      ],
      ['Is there an iPhone version?', 'Not yet — WordNest is on Android (Google Play) for now.'],
    ],
    finalTitle: 'Start your nest of words today',
    finalText: 'Free on Google Play. No account needed.',
    privacy: 'Privacy policy',
    deleteAccount: 'Delete account',
    contact: 'Contact',
    madeWith: 'Made with care in Morocco.',
  },
  fr: {
    dir: 'ltr',
    path: 'fr/',
    label: 'FR',
    title: 'WordNest — apprends des mots qui restent',
    description:
      'Des cartes de vocabulaire gratuites pour toutes les langues : images, exemples, cinq modes d’étude, boîtes de Leitner et séries quotidiennes. Fonctionne hors ligne.',
    nav: { features: 'Fonctions', screens: 'Captures', faq: 'FAQ' },
    cta: 'Disponible sur Google Play',
    eyebrow: 'Gratuit · Android · Sans compte',
    h1: 'Apprends des mots <span>qui restent</span>',
    lead: 'WordNest est une appli de cartes sympa pour toutes les paires de langues. Ajoute des images et des exemples, entraîne-toi de cinq façons, et laisse la répétition espacée ramener chaque mot juste avant que tu l’oublies.',
    watch: 'Voir la vidéo',
    trust: ['Hors ligne', 'Toutes les langues', 'English · Français · العربية'],
    howTitle: 'Comment ça marche',
    how: [
      [
        'Crée un paquet',
        'Choisis un paquet de départ ou crée le tien — anglais → français, allemand → arabe…',
      ],
      [
        'Révise quelques minutes',
        'Retourne, choisis, écris ou écoute. Fixe un objectif adapté à ta journée.',
      ],
      ['Retiens pour de bon', 'WordNest programme chaque mot pour qu’il revienne au bon moment.'],
    ],
    featuresTitle: 'Tout pour retenir tes mots',
    features: [
      [
        'image',
        'Images et exemples',
        'Ajoute une photo, une image du web, une phrase d’exemple et la prononciation à chaque mot.',
      ],
      ['modes', 'Cinq façons de s’entraîner', 'Cartes, QCM, écriture, écoute et association.'],
      [
        'boxes',
        'Répétition espacée ou Leitner',
        'Une planification adaptative, ou sept boîtes de Leitner avec tes propres délais.',
      ],
      [
        'flame',
        'Objectifs et séries',
        'Un objectif quotidien, une série à garder et des statistiques claires.',
      ],
      [
        'badge',
        'Mots difficiles',
        'Les mots difficiles ont un badge et une révision en douceur, sans casser ton planning.',
      ],
      [
        'sparkles',
        'Aide IA',
        'Traductions, exemples et paquets entiers avec ta propre clé Google Gemini gratuite.',
      ],
      [
        'cloud',
        'Hors ligne, synchro si tu veux',
        'Tout reste sur ton téléphone. Connecte-toi seulement pour sauvegarder et synchroniser.',
      ],
      [
        'share',
        'Partager et imprimer',
        'Envoie un paquet à un ami, exporte en CSV ou partage un joli PDF avec images.',
      ],
      [
        'bell',
        'Rappels',
        'Un rappel quotidien et des notifications de mots de tes paquets préférés.',
      ],
    ],
    screensTitle: 'En images',
    screens: [
      ['home', 'Tes paquets et ton objectif'],
      ['flashcard', 'Cartes illustrées'],
      ['choice', 'QCM'],
      ['review', 'Quoi réviser'],
      ['stats', 'Séries et progrès'],
      ['leitner', 'Boîtes de Leitner'],
      ['deck', 'Tags, recherche et IA'],
    ],
    videoTitle: 'Voici Nesty',
    videoText: 'Une visite de WordNest en 45 secondes.',
    video: 'fr',
    alsoIn: 'Aussi en',
    playVideo: 'Lire la vidéo',
    pdfTitle: 'Partage tes paquets en joli PDF',
    pdfText:
      'Chaque mot avec son image, sa traduction, son exemple et ses tags — prêt à imprimer pour la classe ou à envoyer à un ami.',
    faqTitle: 'Questions',
    faq: [
      ['WordNest est-il gratuit ?', 'Oui. WordNest est gratuit et tout fonctionne sans compte.'],
      [
        'Ça marche hors ligne ?',
        'Oui. Tes paquets et tes progrès sont sur ton téléphone. Le compte est facultatif, juste pour sauvegarder et synchroniser.',
      ],
      [
        'Quelles langues puis-je apprendre ?',
        'Toutes les paires : c’est toi qui crées les paquets. L’appli est en anglais, en français et en arabe.',
      ],
      [
        'Comment marche l’IA ?',
        'Elle est facultative. Tu ajoutes ta propre clé Google Gemini gratuite ; elle reste sur ton téléphone et n’est envoyée qu’à Google.',
      ],
      [
        'Y a-t-il une version iPhone ?',
        'Pas encore — WordNest est sur Android (Google Play) pour l’instant.',
      ],
    ],
    finalTitle: 'Commence ton nid de mots aujourd’hui',
    finalText: 'Gratuit sur Google Play. Sans compte.',
    privacy: 'Confidentialité',
    deleteAccount: 'Supprimer le compte',
    contact: 'Contact',
    madeWith: 'Fait avec soin au Maroc.',
  },
  de: {
    dir: 'ltr',
    path: 'de/',
    label: 'DE',
    title: 'WordNest — lerne Wörter, die bleiben',
    description:
      'Kostenlose Vokabel-Karteikarten für jede Sprache: Bilder, Beispiele, fünf Lernmodi, Leitner-Kartei und tägliche Serien. Funktioniert offline.',
    nav: { features: 'Funktionen', screens: 'Screenshots', faq: 'FAQ' },
    cta: 'Jetzt bei Google Play',
    eyebrow: 'Kostenlos · Android · Ohne Konto',
    h1: 'Lerne Wörter, <span>die bleiben</span>',
    lead: 'WordNest ist eine freundliche Karteikarten-App für jedes Sprachpaar. Füge Bilder und Beispiele hinzu, übe auf fünf Arten und lass die verteilte Wiederholung jedes Wort genau dann zurückbringen, bevor du es vergisst.',
    watch: 'Video ansehen',
    trust: ['Offline nutzbar', 'Jedes Sprachpaar', 'App auf English · Français · العربية'],
    howTitle: 'So funktioniert’s',
    how: [
      [
        'Stapel anlegen',
        'Wähle einen Startstapel oder erstelle deinen eigenen — Englisch → Deutsch, Deutsch → Arabisch, alles geht.',
      ],
      [
        'Ein paar Minuten lernen',
        'Karten umdrehen, auswählen, schreiben oder hören. Setz dir ein Tagesziel, das zu dir passt.',
      ],
      [
        'Dauerhaft behalten',
        'WordNest plant jedes Wort so, dass es genau im richtigen Moment wiederkommt.',
      ],
    ],
    featuresTitle: 'Alles, um Wörter zu behalten',
    features: [
      [
        'image',
        'Bilder & Beispiele',
        'Füge zu jedem Wort ein Foto, ein Bild aus dem Web, einen Beispielsatz und die Aussprache hinzu.',
      ],
      [
        'modes',
        'Fünf Arten zu üben',
        'Karteikarten, Multiple Choice, Schreiben, Hören und Zuordnen.',
      ],
      [
        'boxes',
        'Intelligente Wiederholung oder Leitner',
        'Adaptive Planung oder sieben klassische Leitner-Fächer mit eigenen Abständen.',
      ],
      [
        'flame',
        'Ziele & Serien',
        'Ein Tagesziel, eine Serie, die du halten willst, und klare Statistiken.',
      ],
      [
        'badge',
        'Schwierige Wörter',
        'Schwere Wörter bekommen ein Abzeichen und eine sanfte Wiederholung, ohne deinen Plan zu stören.',
      ],
      [
        'sparkles',
        'KI-Hilfe',
        'Übersetzungen, Beispiele und ganze Stapel mit deinem eigenen kostenlosen Google-Gemini-Schlüssel.',
      ],
      [
        'cloud',
        'Offline zuerst, Sync wenn du willst',
        'Alles bleibt auf deinem Handy. Melde dich nur an, um zu sichern und zu synchronisieren.',
      ],
      [
        'share',
        'Teilen & drucken',
        'Schick einen Stapel an Freunde, exportiere als CSV oder teile ein schönes PDF mit Bildern.',
      ],
      [
        'bell',
        'Erinnerungen',
        'Eine tägliche Erinnerung und Wort-Benachrichtigungen aus deinen Lieblingsstapeln.',
      ],
    ],
    screensTitle: 'Ein genauerer Blick',
    screens: [
      ['home', 'Deine Stapel und dein Tagesziel'],
      ['flashcard', 'Karteikarten mit Bildern'],
      ['choice', 'Multiple Choice'],
      ['review', 'Wissen, was dran ist'],
      ['stats', 'Serien und Fortschritt'],
      ['leitner', 'Leitner-Kartei'],
      ['deck', 'Tags, Suche und KI'],
    ],
    videoTitle: 'Das ist Nesty',
    videoText: 'Eine Tour durch WordNest in 45 Sekunden.',
    video: 'de',
    alsoIn: 'Auch auf',
    playVideo: 'Video abspielen',
    pdfTitle: 'Stapel als schönes PDF teilen',
    pdfText:
      'Jedes Wort mit Bild, Übersetzung, Beispiel und Tags — fertig zum Ausdrucken für den Unterricht oder zum Verschicken.',
    faqTitle: 'Fragen',
    faq: [
      [
        'Ist WordNest kostenlos?',
        'Ja. WordNest ist kostenlos und du kannst alles ohne Konto nutzen.',
      ],
      [
        'Funktioniert es offline?',
        'Ja. Deine Stapel und dein Fortschritt sind auf deinem Handy gespeichert. Ein Konto ist optional, nur zum Sichern und Synchronisieren.',
      ],
      [
        'Welche Sprachen kann ich lernen?',
        'Jedes Sprachpaar: Du erstellst die Stapel selbst. Die App selbst gibt es auf Englisch, Französisch und Arabisch.',
      ],
      [
        'Wie funktioniert die KI?',
        'Sie ist optional. Du fügst deinen eigenen kostenlosen Google-Gemini-Schlüssel hinzu; er bleibt auf deinem Handy und wird nur an Google gesendet.',
      ],
      [
        'Gibt es eine iPhone-Version?',
        'Noch nicht — WordNest gibt es im Moment für Android (Google Play).',
      ],
    ],
    finalTitle: 'Starte heute dein Wörter-Nest',
    finalText: 'Kostenlos bei Google Play. Ohne Konto.',
    privacy: 'Datenschutz',
    deleteAccount: 'Konto löschen',
    contact: 'Kontakt',
    madeWith: 'Mit Sorgfalt in Marokko gemacht.',
  },
  ar: {
    dir: 'rtl',
    path: 'ar/',
    label: 'عربي',
    title: 'WordNest — تعلّم كلمات تبقى معك',
    description:
      'بطاقات مفردات مجانية لأي لغة: صور وأمثلة وخمسة أوضاع للدراسة وصناديق لايتنر وسلاسل يومية. يعمل دون اتصال.',
    nav: { features: 'المزايا', screens: 'لقطات', faq: 'أسئلة' },
    cta: 'احصل عليه من Google Play',
    eyebrow: 'مجاني · أندرويد · بدون حساب',
    h1: 'تعلّم كلمات <span>تبقى معك</span>',
    lead: 'WordNest تطبيق بطاقات لطيف لأي زوج من اللغات. أضف صورًا وأمثلة، وتدرّب بخمس طرق، ودع التكرار المتباعد يعيد كل كلمة قبل أن تنساها مباشرة.',
    watch: 'شاهد الفيديو',
    trust: ['يعمل دون اتصال', 'أي زوج لغات', 'English · Français · العربية'],
    howTitle: 'كيف يعمل',
    how: [
      [
        'أنشئ مجموعة',
        'اختر مجموعة جاهزة أو أنشئ مجموعتك — الإنجليزية ← الفرنسية، الألمانية ← العربية، أي لغة.',
      ],
      ['ادرس دقائق قليلة', 'اقلب البطاقات أو اختر أو اكتب أو استمع. حدّد هدفًا يوميًا يناسبك.'],
      ['احفظ إلى الأبد', 'يجدول WordNest كل كلمة لتعود في الوقت المناسب تمامًا.'],
    ],
    featuresTitle: 'كل ما تحتاجه لحفظ الكلمات',
    features: [
      ['image', 'صور وأمثلة', 'أضف صورة أو صورة من الإنترنت وجملة مثال والنطق لكل كلمة.'],
      ['modes', 'خمس طرق للتدرّب', 'بطاقات، اختيار من متعدد، كتابة، استماع، ومطابقة.'],
      [
        'boxes',
        'تكرار ذكي أو صناديق لايتنر',
        'جدولة تتكيّف معك، أو سبعة صناديق لايتنر بفترات تختارها أنت.',
      ],
      ['flame', 'أهداف وسلاسل', 'هدف يومي وسلسلة تحافظ عليها وإحصاءات واضحة لتقدّمك.'],
      ['badge', 'الكلمات الصعبة', 'تحصل الكلمات الصعبة على شارة ومراجعة لطيفة دون أن تفسد جدولك.'],
      [
        'sparkles',
        'مساعد الذكاء الاصطناعي',
        'ترجمات وأمثلة ومجموعات كاملة بمفتاح Google Gemini المجاني الخاص بك.',
      ],
      [
        'cloud',
        'يعمل دون اتصال، ومزامنة إن أردت',
        'كل شيء يبقى على هاتفك. سجّل الدخول فقط للنسخ الاحتياطي والمزامنة.',
      ],
      [
        'share',
        'شارك واطبع',
        'أرسل مجموعة لصديق، أو صدّرها CSV، أو شاركها بصيغة PDF أنيقة مع الصور.',
      ],
      ['bell', 'تذكيرات', 'تذكير يومي وإشعارات بكلمات من مجموعاتك المفضّلة.'],
    ],
    screensTitle: 'نظرة أقرب',
    screens: [
      ['home', 'مجموعاتك وهدفك اليومي'],
      ['flashcard', 'بطاقات مع صور'],
      ['choice', 'اختيار من متعدد'],
      ['review', 'اعرف ما تراجعه'],
      ['stats', 'السلاسل والتقدّم'],
      ['leitner', 'صناديق لايتنر'],
      ['deck', 'وسوم وبحث وذكاء اصطناعي'],
    ],
    videoTitle: 'تعرّف على Nesty',
    videoText: 'جولة في WordNest خلال 45 ثانية.',
    video: 'ar',
    alsoIn: 'متوفر أيضًا بـ',
    playVideo: 'شغّل الفيديو',
    pdfTitle: 'شارك مجموعاتك بصيغة PDF أنيقة',
    pdfText:
      'كل كلمة مع صورتها وترجمتها ومثالها ووسومها — جاهزة للطباعة في القسم أو للإرسال إلى صديق.',
    faqTitle: 'أسئلة شائعة',
    faq: [
      ['هل WordNest مجاني؟', 'نعم. WordNest مجاني ويمكنك استخدام كل شيء بدون حساب.'],
      [
        'هل يعمل دون اتصال؟',
        'نعم. مجموعاتك وتقدّمك محفوظة على هاتفك. الحساب اختياري، فقط للنسخ الاحتياطي والمزامنة بين الهواتف.',
      ],
      [
        'ما اللغات التي يمكنني تعلّمها؟',
        'أي زوج لغات: أنت من ينشئ المجموعات. التطبيق نفسه بالإنجليزية والفرنسية والعربية.',
      ],
      [
        'كيف يعمل الذكاء الاصطناعي؟',
        'هو اختياري. تضيف مفتاح Google Gemini المجاني الخاص بك؛ يبقى على هاتفك ولا يُرسل إلا إلى Google.',
      ],
      ['هل توجد نسخة للآيفون؟', 'ليس بعد — WordNest متوفر على أندرويد (Google Play) حاليًا.'],
    ],
    finalTitle: 'ابدأ عُشّ كلماتك اليوم',
    finalText: 'مجاني على Google Play. بدون حساب.',
    privacy: 'سياسة الخصوصية',
    deleteAccount: 'حذف الحساب',
    contact: 'تواصل',
    madeWith: 'صُنع بعناية في المغرب.',
  },
};

const esc = (text) =>
  String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
const icon = (name) =>
  `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
const playIcon =
  '<svg viewBox="0 0 24 24" aria-hidden="true" class="play"><path fill="currentColor" d="M6 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L7.5 3.64A1 1 0 0 0 6 4.5z"/></svg>';

function page(lang) {
  const t = LOCALES[lang];
  const up = t.path ? '../' : '';
  const play = `${PLAY}&amp;referrer=utm_source%3Dwebsite%26utm_content%3D${lang}`;
  const switcher = Object.entries(LOCALES)
    .map(([code, l]) =>
      code === lang
        ? `<span aria-current="page">${l.label}</span>`
        : `<a href="${up}${l.path}" hreflang="${code}" lang="${code}">${l.label}</a>`,
    )
    .join('');
  const alternates = Object.entries(LOCALES)
    .map(([code, l]) => `<link rel="alternate" hreflang="${code}" href="${BASE}${l.path}">`)
    .join('\n    ');

  return `<!doctype html>
<html lang="${lang}" dir="${t.dir}">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${esc(t.title)}</title>
    <meta name="description" content="${esc(t.description)}">
    <link rel="canonical" href="${BASE}${t.path}">
    ${alternates}
    <link rel="alternate" hreflang="x-default" href="${BASE}">
    <meta property="og:type" content="website">
    <meta property="og:title" content="${esc(t.title)}">
    <meta property="og:description" content="${esc(t.description)}">
    <meta property="og:url" content="${BASE}${t.path}">
    <meta property="og:image" content="${BASE}assets/og-image.png">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="theme-color" content="#4F46E5">
    <link rel="icon" type="image/png" href="${up}assets/favicon.png">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;700;800&amp;family=Noto+Sans+Arabic:wght@400;500;700;800&amp;display=swap" rel="stylesheet">
    <link rel="stylesheet" href="${up}style.css">
  </head>
  <body>
    <header class="nav">
      <div class="wrap nav-inner">
        <a class="brand" href="${up}${t.path}"><img src="${up}assets/logo.png" alt="" width="36" height="36">WordNest</a>
        <nav class="links" aria-label="Main">
          <a href="#features">${esc(t.nav.features)}</a>
          <a href="#screens">${esc(t.nav.screens)}</a>
          <a href="#faq">${esc(t.nav.faq)}</a>
        </nav>
        <div class="langs" aria-label="Language">${switcher}</div>
      </div>
    </header>

    <main>
      <section class="hero">
        <div class="wrap hero-inner">
          <div class="hero-text">
            <p class="eyebrow">${esc(t.eyebrow)}</p>
            <h1>${t.h1}</h1>
            <p class="lead">${esc(t.lead)}</p>
            <div class="actions">
              <a class="btn btn-play" href="${play}" rel="noopener">${playIcon}${esc(t.cta)}</a>
              <a class="btn btn-ghost" href="#video">${esc(t.watch)}</a>
            </div>
            <ul class="trust">${t.trust.map((item) => `<li>${esc(item)}</li>`).join('')}</ul>
          </div>
          <div class="hero-art">
            <div class="phone"><img src="${up}assets/screens/flashcard.webp" alt="" width="540" height="960"></div>
            <img class="nesty" src="${up}assets/nesty.webp" alt="Nesty" width="600" height="600">
          </div>
        </div>
      </section>

      <section class="section">
        <div class="wrap">
          <h2>${esc(t.howTitle)}</h2>
          <ol class="steps">
            ${t.how.map(([title, text], i) => `<li><span class="num">${i + 1}</span><h3>${esc(title)}</h3><p>${esc(text)}</p></li>`).join('\n            ')}
          </ol>
        </div>
      </section>

      <section class="section alt" id="features">
        <div class="wrap">
          <h2>${esc(t.featuresTitle)}</h2>
          <div class="grid">
            ${t.features.map(([ic, title, text]) => `<article class="card">${icon(ic)}<h3>${esc(title)}</h3><p>${esc(text)}</p></article>`).join('\n            ')}
          </div>
        </div>
      </section>

      <section class="section" id="screens">
        <div class="wrap">
          <h2>${esc(t.screensTitle)}</h2>
        </div>
        <div class="gallery" tabindex="0">
          ${t.screens.map(([file, caption]) => `<figure><img src="${up}assets/screens/${file}.webp" alt="${esc(caption)}" width="540" height="960" loading="lazy"><figcaption>${esc(caption)}</figcaption></figure>`).join('\n          ')}
        </div>
      </section>

      <section class="section alt" id="video">
        <div class="wrap split">
          <div>
            <h2>${esc(t.videoTitle)}</h2>
            <p class="muted">${esc(t.videoText)}</p>
            <p class="also">${esc(t.alsoIn)}: ${Object.keys(VIDEOS)
              .filter((code) => code !== t.video)
              .map(
                (code) =>
                  `<a href="https://youtu.be/${VIDEOS[code]}" lang="${code}" rel="noopener">${VIDEO_NAMES[code]}</a>`,
              )
              .join(' · ')}</p>
          </div>
          <button class="yt" type="button" data-id="${VIDEOS[t.video]}" aria-label="${esc(t.playVideo)}">
            <img src="${up}media/poster-${t.video}.webp" alt="" width="960" height="540" loading="lazy">
            <span class="yt-play">${playIcon}</span>
          </button>
        </div>
      </section>

      <section class="section">
        <div class="wrap split pdf">
          <img src="${up}assets/screens/pdf.webp" alt="" width="700" height="990" loading="lazy">
          <div>
            <h2>${esc(t.pdfTitle)}</h2>
            <p class="muted">${esc(t.pdfText)}</p>
          </div>
        </div>
      </section>

      <section class="section alt" id="faq">
        <div class="wrap narrow">
          <h2>${esc(t.faqTitle)}</h2>
          ${t.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n          ')}
        </div>
      </section>

      <section class="final">
        <div class="wrap final-inner">
          <img src="${up}assets/nesty-point.webp" alt="" width="600" height="600" loading="lazy">
          <div>
            <h2>${esc(t.finalTitle)}</h2>
            <p>${esc(t.finalText)}</p>
            <a class="btn btn-light" href="${play}" rel="noopener">${playIcon}${esc(t.cta)}</a>
          </div>
        </div>
      </section>
    </main>

    <footer class="footer">
      <div class="wrap footer-inner">
        <span>© 2026 WordNest · ${esc(t.madeWith)}</span>
        <nav aria-label="Legal">
          <a href="${PRIVACY}">${esc(t.privacy)}</a>
          <a href="${DELETE}">${esc(t.deleteAccount)}</a>
          <a href="mailto:${CONTACT}">${esc(t.contact)}</a>
        </nav>
      </div>
    </footer>
    <script>
      // The YouTube player loads only when the visitor taps play (keeps the page light).
      document.querySelectorAll('.yt').forEach((button) => {
        button.addEventListener('click', () => {
          const frame = document.createElement('iframe');
          frame.src = 'https://www.youtube-nocookie.com/embed/' + button.dataset.id + '?autoplay=1&rel=0';
          frame.title = button.getAttribute('aria-label');
          frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
          frame.allowFullscreen = true;
          frame.className = 'yt-frame';
          button.replaceWith(frame);
        });
      });
    </script>
  </body>
</html>
`;
}

for (const [lang, t] of Object.entries(LOCALES)) {
  const dir = path.join(OUT, t.path);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), page(lang));
  console.log(`docs/site/${t.path}index.html`);
}
