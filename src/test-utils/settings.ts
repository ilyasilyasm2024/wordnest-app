import { fireEvent, screen } from '@testing-library/react-native';

/** Opens a collapsed Settings section (`section-<name>` header). */
export async function openSection(section: string): Promise<void> {
  await fireEvent.press(await screen.findByTestId(`section-${section}`));
}
