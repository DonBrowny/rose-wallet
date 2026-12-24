import { themes, type ThemeName } from '@/theme/themes'
import { act } from '@testing-library/react-native'
import { useSyncExternalStore } from 'react'

/**
 * The Unistyles mock knows only the first theme, Light. This makes `useUnistyles` follow a theme the spec chooses and
 * changes, as on the phone. Stylesheets keep Light: they are made once, when their file is loaded.
 * `jest.restoreAllMocks()` puts the mock back.
 */
export function mockActiveTheme(start: ThemeName, { followsPhone = false } = {}) {
  // The mock itself: `import * as` would give a copy, and a spy on it is not seen by the components.
  const unistyles: typeof import('react-native-unistyles') = jest.requireMock('react-native-unistyles')
  let active = { themeName: start, hasAdaptiveThemes: followsPhone }
  const listeners = new Set<() => void>()
  const subscribe = (listener: () => void) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }

  jest.spyOn(unistyles, 'useUnistyles').mockImplementation(() => {
    const { themeName, hasAdaptiveThemes } = useSyncExternalStore(subscribe, () => active)
    const rt = { ...unistyles.UnistylesRuntime, themeName, hasAdaptiveThemes } as unknown as ReturnType<
      typeof unistyles.useUnistyles
    >['rt']
    return { theme: themes[themeName], rt }
  })

  return {
    /** To another theme. `followsPhone` stays as it is when it is left out. */
    change: (name: ThemeName, { followsPhone = active.hasAdaptiveThemes } = {}) =>
      act(async () => {
        active = { themeName: name, hasAdaptiveThemes: followsPhone }
        for (const listener of listeners) listener()
      }),
  }
}
