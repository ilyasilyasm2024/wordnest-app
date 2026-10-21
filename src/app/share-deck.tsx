import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

import { Button, Card, EmptyState, Screen, Text } from '@/components';
import { useDb } from '@/db';
import { useDeck } from '@/features/decks/hooks';
import { exportCsv, exportFileName } from '@/features/import-export/csv';
import { shareCsvFile, shareDeckFile, shareDeckPdf } from '@/features/import-export/files';
import { getExportCards, getExportCardsWithImages } from '@/features/import-export/repository';
import { packageFileName } from '@/features/share/deckPackage';
import { deckPdfHtml } from '@/features/share/pdf';
import { pdfImageDataUri } from '@/features/share/pdfImages';
import { PDF_LOGO } from '@/features/share/pdfLogo';
import { buildDeckPackage } from '@/features/share/repository';
import { now } from '@/lib/time';

/** Send a deck: as a WordNest file, a PDF or a CSV (no account needed). */
export default function ShareDeckScreen() {
  const { t, i18n } = useTranslation();
  const db = useDb();
  const { deckId } = useLocalSearchParams<{ deckId: string }>();
  const deck = useDeck(deckId);
  const [pdfBusy, setPdfBusy] = useState(false);

  if (!deck) {
    return (
      <Screen edges={['bottom']} testID="screen-share-deck">
        <EmptyState icon="alert-circle-outline" title={t('decks.notFound')} />
      </Screen>
    );
  }

  const title = t('share.dialogTitle', { name: deck.name });
  const sendFile = () => {
    const text = buildDeckPackage(db, deck.id, now());
    if (text) shareDeckFile(packageFileName(deck.name), text, title).catch(() => {});
  };
  const language = (code: string) => t(`languages.${code}`, { defaultValue: code });
  const sendPdf = async () => {
    setPdfBusy(true);
    try {
      // Pictures are embedded as small JPEGs, one at a time to keep memory low.
      const cards = [];
      for (const { imageUri, ...card } of getExportCardsWithImages(db, deck.id)) {
        cards.push({ ...card, image: imageUri ? await pdfImageDataUri(imageUri) : null });
      }
      const html = deckPdfHtml(
        { name: deck.name, description: deck.description },
        cards,
        {
          tagline: t('settings.tagline'),
          subtitle: `${t('decks.languagePair', {
            source: language(deck.sourceLang),
            target: language(deck.targetLang),
          })} · ${t('decks.cardCount', { count: cards.length })}`,
          term: t('share.pdfTerm'),
          translation: t('share.pdfTranslation'),
          example: t('share.pdfExample'),
          madeWith: t('share.pdfMadeWith'),
          getApp: t('share.pdfGetApp'),
          exported: t('share.pdfExported', { date: now().toLocaleDateString(i18n.language) }),
        },
        PDF_LOGO,
      );
      await shareDeckPdf(exportFileName(deck.name).replace(/\.csv$/, '.pdf'), html, title);
    } finally {
      setPdfBusy(false);
    }
  };
  const sendCsv = () => {
    shareCsvFile(exportFileName(deck.name), exportCsv(getExportCards(db, deck.id)), title).catch(
      () => {},
    );
  };

  return (
    <Screen scroll edges={['bottom']} testID="screen-share-deck">
      <Text variant="heading">{deck.name}</Text>
      <Card>
        <Text color="secondary">{t('share.fileHelp')}</Text>
        <Button
          label={t('share.sendFile')}
          icon="document-outline"
          onPress={sendFile}
          fullWidth
          testID="share-file"
        />
        <Button
          label={t('share.sendPdf')}
          icon="document-text-outline"
          variant="secondary"
          loading={pdfBusy}
          disabled={pdfBusy}
          onPress={() => {
            sendPdf().catch((pdfError: unknown) => {
              console.warn('PDF export failed', pdfError);
              Alert.alert(t('share.pdfFailed'), String(pdfError).slice(0, 300));
            });
          }}
          fullWidth
          testID="share-pdf"
        />
        <Button
          label={t('importExport.exportCsv')}
          icon="grid-outline"
          variant="secondary"
          onPress={sendCsv}
          fullWidth
          testID="share-csv"
        />
      </Card>
    </Screen>
  );
}
