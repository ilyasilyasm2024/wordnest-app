import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Modal, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { Button, IconButton, Text, TextField } from '@/components';
import { makeStyles, useTheme } from '@/theme';

import { googleImagesUrl, saveCardImageFromUrl } from '../images';
import { CardImage } from './CardImage';

/**
 * Injected into Google Images: a tap on a picture sends its address to the app instead of
 * opening Google's viewer (best available source: the large preview if present, else the thumb).
 */
const PICK_SCRIPT = `
(function () {
  if (window.__wordnestPicker) return;
  window.__wordnestPicker = true;
  document.addEventListener('click', function (event) {
    var node = event.target;
    var img = node && node.tagName === 'IMG' ? node : node && node.querySelector ? node.querySelector('img') : null;
    if (!img) { var p = node; while (p && p.tagName !== 'IMG' && p.parentElement) { p = p.parentElement; if (p.querySelector && p.querySelector('img')) { img = p.querySelector('img'); break; } } }
    if (!img) return;
    var src = img.currentSrc || img.src || img.getAttribute('data-src') || '';
    if (!src || (img.naturalWidth && img.naturalWidth < 40)) return;
    event.preventDefault();
    event.stopPropagation();
    window.ReactNativeWebView.postMessage(JSON.stringify({ src: src }));
  }, true);
})();
true;
`;

type Props = {
  visible: boolean;
  initialTerm: string;
  onClose: () => void;
  /** Called with the stored picture's URI. */
  onPicked: (uri: string) => void;
};

/** Google Images inside the app: tap a picture → "Use this picture" → saved to the card. */
export function ImageSearchModal({ visible, initialTerm, onClose, onPicked }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles();
  const [term, setTerm] = useState(initialTerm);
  const [query, setQuery] = useState(initialTerm);
  const [candidate, setCandidate] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  const onMessage = (event: WebViewMessageEvent) => {
    try {
      const { src } = JSON.parse(event.nativeEvent.data) as { src?: unknown };
      if (typeof src === 'string' && src) {
        setCandidate(src);
        setError(false);
      }
    } catch {
      // Not our message.
    }
  };

  const use = async () => {
    if (!candidate) return;
    setSaving(true);
    setError(false);
    try {
      const uri = await saveCardImageFromUrl(candidate);
      setCandidate(null);
      onPicked(uri);
      onClose();
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <IconButton
            icon="close"
            accessibilityLabel={t('common.cancel')}
            onPress={onClose}
            testID="image-search-close"
          />
          <View style={styles.grow}>
            <TextField
              value={term}
              onChangeText={setTerm}
              onSubmitEditing={() => setQuery(term)}
              returnKeyType="search"
              autoCapitalize="none"
              testID="image-search-input"
            />
          </View>
          <IconButton
            icon="search"
            accessibilityLabel={t('cards.searchGoogle')}
            onPress={() => setQuery(term)}
            testID="image-search-go"
          />
        </View>
        <Text variant="caption" color="secondary" style={styles.hint}>
          {t('cards.imageSearchHint')}
        </Text>
        <WebView
          key={query}
          source={{ uri: googleImagesUrl(query) }}
          injectedJavaScript={PICK_SCRIPT}
          onMessage={onMessage}
          style={styles.grow}
          testID="image-search-web"
        />
        {candidate && (
          <View style={styles.panel} testID="image-search-panel">
            <CardImage uri={candidate} testID="image-search-preview" />
            {error && (
              <Text variant="caption" color="danger" testID="image-search-error">
                {t('cards.imageSearchError')}
              </Text>
            )}
            {saving ? (
              <ActivityIndicator color={theme.colors.primary} />
            ) : (
              <View style={styles.actions}>
                <Button
                  label={t('cards.imageSearchAnother')}
                  variant="ghost"
                  onPress={() => setCandidate(null)}
                  testID="image-search-another"
                />
                <View style={styles.grow}>
                  <Button
                    label={t('cards.imageSearchUse')}
                    icon="checkmark"
                    onPress={() => {
                      use().catch(() => setError(true));
                    }}
                    fullWidth
                    testID="image-search-use"
                  />
                </View>
              </View>
            )}
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const useStyles = makeStyles((theme) => ({
  screen: { flex: 1, backgroundColor: theme.colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.sm,
  },
  grow: { flex: 1 },
  hint: { paddingHorizontal: theme.spacing.lg, paddingBottom: theme.spacing.sm },
  panel: {
    gap: theme.spacing.sm,
    padding: theme.spacing.lg,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  actions: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
}));
