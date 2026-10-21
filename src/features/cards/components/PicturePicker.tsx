import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, View } from 'react-native';

import { Button, Text } from '@/components';
import { makeStyles, useTheme } from '@/theme';

import { pickCardImage, type ImageSource } from '../images';
import { CardImage } from './CardImage';
import { ImageSearchModal } from './ImageSearchModal';

type Props = {
  value: string | null | undefined;
  onChange: (uri: string | null) => void;
  /** The word, for "Search on Google Images". */
  searchTerm?: string;
};

/** Card picture: preview + take photo / choose from gallery / remove. */
export function PicturePicker({ value, onChange, searchTerm = '' }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles();
  const [busy, setBusy] = useState(false);

  const pick = async (source: ImageSource) => {
    setBusy(true);
    try {
      const result = await pickCardImage(source);
      if (result.status === 'picked') onChange(result.uri);
      if (result.status === 'denied') {
        Alert.alert(t('cards.cameraDeniedTitle'), t('cards.cameraDeniedMessage'));
      }
    } catch {
      Alert.alert(t('cards.pictureError'));
    } finally {
      setBusy(false);
    }
  };

  const [searching, setSearching] = useState(false);

  return (
    <View style={styles.container}>
      <Text variant="label" color="secondary">
        {t('cards.picture')}
      </Text>
      {value ? <CardImage uri={value} testID="card-picture-preview" /> : null}
      {busy ? (
        <ActivityIndicator color={theme.colors.primary} testID="card-picture-busy" />
      ) : (
        <View style={styles.actions}>
          <Button
            label={t('cards.takePhoto')}
            icon="camera-outline"
            variant="secondary"
            size="sm"
            onPress={() => pick('camera')}
            testID="card-take-photo"
          />
          <Button
            label={t('cards.choosePicture')}
            icon="images-outline"
            variant="secondary"
            size="sm"
            onPress={() => pick('library')}
            testID="card-choose-picture"
          />
          <Button
            label={t('cards.searchGoogle')}
            icon="search-outline"
            variant="secondary"
            size="sm"
            disabled={!searchTerm.trim()}
            onPress={() => setSearching(true)}
            testID="card-search-google"
          />
          {value ? (
            <Button
              label={t('cards.removePicture')}
              icon="trash-outline"
              variant="ghost"
              size="sm"
              onPress={() => onChange(null)}
              testID="card-remove-picture"
            />
          ) : null}
        </View>
      )}
      {searching && (
        <ImageSearchModal
          visible
          initialTerm={searchTerm}
          onClose={() => setSearching(false)}
          onPicked={onChange}
        />
      )}
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  container: { gap: theme.spacing.xs },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
}));
