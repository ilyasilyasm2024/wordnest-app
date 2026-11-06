import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

import { Button, Card, EmptyState, Screen, Text } from '@/components';
import { useDb } from '@/db';
import { useDeck } from '@/features/decks/hooks';
import { exportCsv, exportFileName } from '@/features/import-export/csv';
import {
  shareCsvFile,
  shareDeckFile,
  shareDeckPdf,
  type ExportAction,
  type ExportResult,
} from '@/features/import-export/files';
import { getExportCards, getExportCardsWithImages } from '@/features/import-export/repository';
import { packageFileName } from '@/features/share/deckPackage';
import { deckPdfHtml } from '@/features/share/pdf';
import { pdfImageDataUri } from '@/features/share/pdfImages';
import { PDF_LOGO } from '@/features/share/pdfLogo';
import { buildDeckPackage } from '@/features/share/repository';
import { now } from '@/lib/time';

/** Send a deck, or keep a copy on the phone: as a WordNest file, a PDF or a CSV (no account needed). */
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
  const pdfName = exportFileName(deck.name).replace(/\.csv$/, '.pdf');
  const done = (fileName: string) => (result: ExportResult) => {
    if (result === 'saved') {
      Alert.alert(t('share.savedTitle'), t('share.savedMessage', { name: fileName }));
    }
  };
  const failed = (action: ExportAction) => (error: unknown) => {
    console.warn('Export failed', error);
    if (action === 'save') Alert.alert(t('share.saveFailed'), String(error).slice(0, 300));
  };
  const sendFile = (action: ExportAction) => {
    const text = buildDeckPackage(db, deck.id, now());
    const fileName = packageFileName(deck.name);
    if (text) shareDeckFile(fileName, text, title, action).then(done(fileName), failed(action));
  };
  const language = (code: string) => t(`languages.${code}`, { defaultValue: code });
  const sendPdf = async (action: ExportAction) => {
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
      done(pdfName)(await shareDeckPdf(pdfName, html, title, action));
    } finally {
      setPdfBusy(false);
    }
  };
  const pdf = (action: ExportAction) => {
    sendPdf(action).catch((pdfError: unknown) => {
      console.warn('PDF export failed', pdfError);
      Alert.alert(
        t(action === 'save' ? 'share.saveFailed' : 'share.pdfFailed'),
        String(pdfError).slice(0, 300),
      );
    });
  };
  const sendCsv = (action: ExportAction) => {
    const fileName = exportFileName(deck.name);
    shareCsvFile(fileName, exportCsv(getExportCards(db, deck.id)), title, action).then(
      done(fileName),
      failed(action),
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
          onPress={() => sendFile('share')}
          fullWidth
          testID="share-file"
        />
        <Button
          label={t('share.sendPdf')}
          icon="document-text-outline"
          variant="secondary"
          loading={pdfBusy}
          disabled={pdfBusy}
          onPress={() => pdf('share')}
          fullWidth
          testID="share-pdf"
        />
        <Button
          label={t('importExport.exportCsv')}
          icon="grid-outline"
          variant="secondary"
          onPress={() => sendCsv('share')}
          fullWidth
          testID="share-csv"
        />
      </Card>
      <Card>
        <Text variant="label">{t('share.saveTitle')}</Text>
        <Text color="secondary">{t('share.saveHelp')}</Text>
        <Button
          label={t('share.saveFile')}
          icon="download-outline"
          variant="secondary"
          onPress={() => sendFile('save')}
          fullWidth
          testID="save-file"
        />
        <Button
          label={t('share.savePdf')}
          icon="download-outline"
          variant="secondary"
          loading={pdfBusy}
          disabled={pdfBusy}
          onPress={() => pdf('save')}
          fullWidth
          testID="save-pdf"
        />
        <Button
          label={t('share.saveCsv')}
          icon="download-outline"
          variant="secondary"
          onPress={() => sendCsv('save')}
          fullWidth
          testID="save-csv"
        />
      </Card>
    </Screen>
  );
}
