import TabLayout from '@/app/(tabs)/_layout';
import DecksScreen from '@/app/(tabs)/index';
import ReviewScreen from '@/app/(tabs)/review';
import SettingsScreen from '@/app/(tabs)/settings';
import StatsScreen from '@/app/(tabs)/stats';
import RootLayout from '@/app/_layout';
import EditCardScreen from '@/app/deck/[deckId]/card/[cardId]';
import NewCardScreen from '@/app/deck/[deckId]/card/new';
import EditDeckScreen from '@/app/deck/[deckId]/edit';
import DeckScreen from '@/app/deck/[deckId]/index';
import NewDeckScreen from '@/app/deck/new';
import ImportScreen from '@/app/import';
import SearchScreen from '@/app/search';
import AiDeckScreen from '@/app/ai-deck';
import ShareDeckScreen from '@/app/share-deck';
import OnboardingScreen from '@/app/onboarding';
import StarterScreen from '@/app/starter';
import StudyScreen from '@/app/study';
import TagsScreen from '@/app/tags';
import ThemePreviewScreen from '@/app/theme-preview';

/**
 * The app's route map for `renderRouter`. Keep in sync with src/app/ —
 * `src/app/__tests__/routes.test.ts` fails if a route file is missing here.
 */
export const appRoutes = {
  _layout: RootLayout,
  '(tabs)/_layout': TabLayout,
  '(tabs)/index': DecksScreen,
  '(tabs)/review': ReviewScreen,
  '(tabs)/stats': StatsScreen,
  '(tabs)/settings': SettingsScreen,
  'deck/new': NewDeckScreen,
  'deck/[deckId]/index': DeckScreen,
  'deck/[deckId]/edit': EditDeckScreen,
  'deck/[deckId]/card/new': NewCardScreen,
  'deck/[deckId]/card/[cardId]': EditCardScreen,
  import: ImportScreen,
  search: SearchScreen,
  'ai-deck': AiDeckScreen,
  'share-deck': ShareDeckScreen,
  onboarding: OnboardingScreen,
  starter: StarterScreen,
  study: StudyScreen,
  tags: TagsScreen,
  'theme-preview': ThemePreviewScreen,
};
