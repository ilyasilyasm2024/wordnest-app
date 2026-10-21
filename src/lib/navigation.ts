import { useRouter, type Href } from 'expo-router';
import { useCallback } from 'react';
import { Keyboard, Platform } from 'react-native';

/**
 * How form screens (new deck, new card) are presented: a sheet on iOS, a regular pushed screen
 * elsewhere (Android has no real sheet; a plain push keeps the back gesture/animation consistent).
 */
export function formPresentation(platform: typeof Platform.OS = Platform.OS): 'modal' | 'card' {
  return platform === 'ios' ? 'modal' : 'card';
}

/**
 * Goes back when there is history; otherwise (screen opened directly, e.g. via a deep link)
 * replaces the current screen with `fallback` (the logical parent, home by default).
 * Always closes the keyboard first.
 */
export function useGoBack(fallback: Href = '/') {
  const router = useRouter();
  return useCallback(() => {
    Keyboard.dismiss();
    if (router.canGoBack()) router.back();
    else router.replace(fallback);
  }, [router, fallback]);
}

/** Returns to the home tab, closing every screen stacked on top of it. */
export function useGoHome() {
  const router = useRouter();
  return useCallback(() => {
    Keyboard.dismiss();
    if (router.canDismiss()) router.dismissAll();
    else router.replace('/');
  }, [router]);
}
