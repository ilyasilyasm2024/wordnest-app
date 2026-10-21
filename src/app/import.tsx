import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { Button, Card, Chip, Icon, Screen, Text, TextField } from '@/components';
import { notifyChanged, useDb } from '@/db';
import { LanguagePicker } from '@/features/decks/components/LanguagePicker';
import { useDeck } from '@/features/decks/hooks';
import {
  buildImport,
  guessMapping,
  IMPORT_FIELDS,
  parseCsv,
  type ColumnMapping,
  type ImportField,
  type ParsedCsv,
} from '@/features/import-export/csv';
import { pickCsvFile, UnsupportedFileError } from '@/features/import-export/files';
import {
  countDuplicates,
  importCards,
  importIntoNewDeck,
  type DuplicateMode,
  type ImportSummary,
} from '@/features/import-export/repository';
import { DeckPackagePreview } from '@/features/share/components/DeckPackagePreview';
import { parseDeckPackage, type DeckPackage } from '@/features/share/deckPackage';
import { useGoBack } from '@/lib/navigation';
import { now } from '@/lib/time';
import { makeStyles } from '@/theme';

const REQUIRED: readonly ImportField[] = ['term', 'translation'];
const PREVIEW_ROWS = 10;

type Loaded = { name: string; parsed: ParsedCsv };

/** Import a CSV into a deck (`?deckId=…`) or into a new deck. */
export default function ImportScreen() {
  const { t } = useTranslation();
  const styles = useStyles();
  const db = useDb();
  const { deckId } = useLocalSearchParams<{ deckId?: string }>();
  const deck = useDeck(deckId);
  const goBack = useGoBack(deckId ? `/deck/${deckId}` : '/');

  const [file, setFile] = useState<Loaded | null>(null);
  const [hasHeader, setHasHeader] = useState(false);
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [duplicates, setDuplicates] = useState<DuplicateMode>('skip');
  const [deckName, setDeckName] = useState('');
  const [sourceLang, setSourceLang] = useState('en');
  const [targetLang, setTargetLang] = useState('ar');
  const [message, setMessage] = useState<string | null>(null);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [pkg, setPkg] = useState<DeckPackage | null>(null);

  const choose = async () => {
    setMessage(null);
    try {
      const picked = await pickCsvFile();
      if (!picked) return;
      const asPackage = parseDeckPackage(picked.text);
      if (asPackage.ok) {
        setPkg(asPackage.value);
        return;
      }
      if (asPackage.error !== 'notWordNest') {
        setMessage(t(`share.errors.${asPackage.error}`));
        return;
      }
      const parsed = parseCsv(picked.text);
      if (parsed.rows.length === 0) {
        setMessage(t('importExport.empty'));
        return;
      }
      const guess = guessMapping(parsed.rows);
      setFile({ name: picked.name, parsed });
      setHasHeader(guess.hasHeader);
      setMapping(guess.mapping);
      setDeckName(picked.name.replace(/\.[^.]+$/, ''));
    } catch (error) {
      if (error instanceof UnsupportedFileError) {
        setMessage(t('importExport.unsupported'));
      } else {
        // Shown under the message (and in the dev logs) so a failing file can be diagnosed.
        console.warn('Import: could not read the file', error);
        setMessage(`${t('importExport.unreadable')}\n${String(error).slice(0, 200)}`);
      }
    }
  };

  if (pkg) {
    return (
      <Screen scroll edges={['bottom']} testID="screen-import">
        <Text color="secondary">{t('share.received')}</Text>
        <DeckPackagePreview pkg={pkg} />
      </Screen>
    );
  }

  if (summary) {
    return (
      <Screen edges={['bottom']} testID="screen-import">
        <View style={styles.done}>
          <Icon name="checkmark-circle-outline" size="xl" color="success" />
          <Text variant="heading" align="center" testID="import-done">
            {t('importExport.done', { count: summary.imported })}
          </Text>
          {summary.skipped > 0 && (
            <Text color="secondary" align="center" testID="import-skipped">
              {t('importExport.skipped', { count: summary.skipped })}
            </Text>
          )}
          <Button label={t('common.done')} onPress={goBack} fullWidth testID="import-finish" />
        </View>
      </Screen>
    );
  }

  if (!file) {
    return (
      <Screen scroll edges={['bottom']} testID="screen-import">
        {deck && (
          <Text variant="subheading" testID="import-target">
            {deck.name}
          </Text>
        )}
        <Card>
          <Text color="secondary">{t('importExport.help')}</Text>
        </Card>
        <Button
          label={t('importExport.chooseFile')}
          icon="document-text-outline"
          size="lg"
          onPress={choose}
          fullWidth
          testID="import-choose"
        />
        {message && (
          <Text color="danger" testID="import-message">
            {message}
          </Text>
        )}
      </Screen>
    );
  }

  const { rows, columnCount } = file.parsed;
  const built = buildImport(rows, mapping, hasHeader);
  const duplicateCount = countDuplicates(db, deck?.id, built.items);
  const canImport =
    built.items.length > 0 &&
    REQUIRED.every((field) => mapping[field] !== undefined) &&
    (deck || (deckName.trim() && sourceLang !== targetLang));

  const columnLabel = (index: number) => {
    const first = rows[0]?.[index] ?? '';
    return hasHeader && first
      ? first
      : `${t('importExport.column', { n: index + 1 })}${first ? `: ${first.slice(0, 16)}` : ''}`;
  };

  const runImport = () => {
    try {
      const at = now();
      const result = deck
        ? importCards(db, deck.id, built.items, duplicates, at)
        : importIntoNewDeck(
            db,
            { name: deckName, sourceLang, targetLang, color: '0' },
            built.items,
            duplicates,
            at,
          );
      notifyChanged('decks', 'cards', 'card_progress', 'tags', 'card_tags');
      setSummary(result);
    } catch {
      setMessage(t('importExport.failed'));
    }
  };

  return (
    <Screen scroll edges={['bottom']} testID="screen-import">
      <Text variant="caption" color="muted" testID="import-file">
        {t('importExport.fileLabel', { name: file.name })}
      </Text>

      <View style={styles.field}>
        <Text variant="label" color="secondary">
          {t('importExport.headerRow')}
        </Text>
        <View style={styles.chips}>
          <Chip
            label={t('importExport.yes')}
            selected={hasHeader}
            onPress={() => setHasHeader(true)}
            testID="import-header-yes"
          />
          <Chip
            label={t('importExport.no')}
            selected={!hasHeader}
            onPress={() => setHasHeader(false)}
            testID="import-header-no"
          />
        </View>
      </View>

      {IMPORT_FIELDS.map((field) => (
        <View key={field} style={styles.field}>
          <Text variant="label" color="secondary">
            {t('importExport.columnFor', { field: t(`importExport.fields.${field}`) })}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}
          >
            {!REQUIRED.includes(field) && (
              <Chip
                label={t('importExport.none')}
                selected={mapping[field] === undefined}
                onPress={() => setMapping({ ...mapping, [field]: undefined })}
                testID={`map-${field}-none`}
              />
            )}
            {Array.from({ length: columnCount }, (_, index) => (
              <Chip
                key={index}
                label={columnLabel(index)}
                selected={mapping[field] === index}
                onPress={() => setMapping({ ...mapping, [field]: index })}
                testID={`map-${field}-${index}`}
              />
            ))}
          </ScrollView>
        </View>
      ))}

      <Card testID="import-preview">
        <Text variant="subheading">{t('importExport.preview')}</Text>
        {built.items.slice(0, PREVIEW_ROWS).map((item) => (
          <Text key={item.line} variant="bodySmall" numberOfLines={1}>
            {item.input.term} → {item.input.translation}
            {item.tags.length > 0 ? `  ${item.tags.map((tag) => `#${tag}`).join(' ')}` : ''}
          </Text>
        ))}
        <Text variant="label" color="success" testID="import-ready">
          {t('importExport.ready', { count: built.items.length })}
        </Text>
        {built.errors.length > 0 && (
          <Text variant="caption" color="warning" testID="import-errors">
            {t('importExport.errors', { count: built.errors.length })}
            {'\n'}
            {built.errors
              .slice(0, 3)
              .map((error) =>
                t('importExport.errorLine', {
                  line: error.line,
                  field: t(
                    `importExport.fields.${error.reason === 'missingTerm' ? 'term' : 'translation'}`,
                  ),
                }),
              )
              .join('\n')}
          </Text>
        )}
      </Card>

      {duplicateCount > 0 && (
        <View style={styles.field}>
          <Text variant="label" color="warning" testID="import-duplicates">
            {t('importExport.duplicates', { count: duplicateCount })}
          </Text>
          <View style={styles.chips}>
            <Chip
              label={t('importExport.skipDuplicates')}
              selected={duplicates === 'skip'}
              onPress={() => setDuplicates('skip')}
              testID="import-dup-skip"
            />
            <Chip
              label={t('importExport.keepDuplicates')}
              selected={duplicates === 'keep'}
              onPress={() => setDuplicates('keep')}
              testID="import-dup-keep"
            />
          </View>
        </View>
      )}

      {!deck && (
        <Card>
          <Text variant="subheading">{t('importExport.newDeck')}</Text>
          <TextField
            label={t('importExport.deckName')}
            value={deckName}
            onChangeText={setDeckName}
            testID="import-deck-name"
          />
          <Text variant="label" color="secondary">
            {t('decks.sourceLang')}
          </Text>
          <LanguagePicker
            value={sourceLang}
            onChange={setSourceLang}
            testIDPrefix="import-source"
          />
          <Text variant="label" color="secondary">
            {t('decks.targetLang')}
          </Text>
          <LanguagePicker
            value={targetLang}
            onChange={setTargetLang}
            testIDPrefix="import-target-lang"
          />
        </Card>
      )}

      {message && (
        <Text color="danger" testID="import-message">
          {message}
        </Text>
      )}
      <Button
        label={t('importExport.importButton')}
        icon="download-outline"
        size="lg"
        onPress={runImport}
        disabled={!canImport}
        fullWidth
        testID="import-run"
      />
    </Screen>
  );
}

const useStyles = makeStyles((theme) => ({
  field: { gap: theme.spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
  done: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: theme.spacing.md },
}));
