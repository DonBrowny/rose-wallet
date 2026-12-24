import { showTheme } from '@/theme/active-theme'
import { themeNames } from '@/unistyles'
import { ReactNode } from 'react'
import { Pressable, Text, View } from 'react-native'
import { UnistylesRuntime, useUnistyles } from 'react-native-unistyles'
import { storyRenderedTestId } from './gallery-link'
import { styles } from './theme-switch.styles'

export type GalleryThemeName = (typeof themeNames)[number]

/** Switches the whole app to a theme. The theme buttons and a deep link's `theme` both go through here. */
export function setGalleryTheme(name: GalleryThemeName) {
  // Also when it is the theme in use: while the app follows the phone, it would change under a story.
  if (UnistylesRuntime.themeName !== name || UnistylesRuntime.hasAdaptiveThemes) {
    showTheme(name)
  }
}

interface ThemeSwitchProps {
  storyId: string
  children: ReactNode
}

// Wraps every story: one button for each registered theme, then the story on that theme's background.
// Test IDs, for Maestro: `gallery-theme-<name>` on each button, `gallery-canvas` on the canvas, and
// `gallery-story:<storyId>:<theme>` (see `storyRenderedTestId`) on the story inside it.
export function ThemeSwitch({ storyId, children }: ThemeSwitchProps) {
  const { rt } = useUnistyles()

  return (
    <View style={styles.container}>
      <View
        accessibilityRole='radiogroup'
        style={styles.bar}
      >
        {themeNames.map((name) => {
          const isSelected = rt.themeName === name

          return (
            <Pressable
              key={name}
              testID={`gallery-theme-${name}`}
              accessibilityRole='radio'
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${name} theme`}
              onPress={() => setGalleryTheme(name)}
              style={styles.option(isSelected)}
            >
              <Text style={styles.optionLabel(isSelected)}>{name}</Text>
            </Pressable>
          )
        })}
      </View>
      {/* Keyed by theme: a theme change remounts the story. Styles that a Pressable computes once
          (a pressed look drawn with testOnly_pressed) would otherwise keep the old theme's colours. */}
      <View
        key={rt.themeName}
        testID='gallery-canvas'
        style={styles.canvas}
      >
        <View
          testID={storyRenderedTestId(storyId, rt.themeName ?? '')}
          style={styles.story}
        >
          {children}
        </View>
      </View>
    </View>
  )
}
