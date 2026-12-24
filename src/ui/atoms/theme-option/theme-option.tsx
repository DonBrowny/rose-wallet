import { SYSTEM, themeChoiceName, type ThemeChoice, type ThemeName } from '@/theme/themes'
import { Text } from '@/ui/atoms/text/text'
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native'
import { styles } from './theme-option.styles'

export interface ThemeOptionProps {
  theme: ThemeChoice
  /** The one chosen in Settings. */
  selected?: boolean
  onPress?: () => void
  /** Draws the pressed state without a touch: for the gallery, to compare states side by side. */
  showPressed?: boolean
  /**
   * The swatch gets `${testID}-swatch`, each screen in it `${testID}-${theme}`, and its bars that with `-card` and
   * `-accent`.
   */
  testID?: string
  /** Layout only: flex, margins. */
  style?: StyleProp<ViewStyle>
}

/** One theme to choose in Settings (12): a small screen in its colours over its name. System is half Light, half Dark. */
export function ThemeOption({
  theme,
  selected = false,
  onPress,
  showPressed = false,
  testID,
  style,
}: ThemeOptionProps) {
  const isSystem = theme === SYSTEM
  const name = themeChoiceName(theme)
  const screens: ThemeName[] = isSystem ? ['light', 'dark'] : [theme]
  const child = (part: string) => (testID ? `${testID}-${part}` : undefined)

  return (
    <Pressable
      testID={testID}
      accessibilityRole='radio'
      accessibilityLabel={isSystem ? `${name}, follows your phone` : name}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.option(selected, pressed || showPressed), style]}
    >
      <View
        testID={child('swatch')}
        style={styles.swatch}
      >
        {screens.map((screen) => (
          <View
            key={screen}
            testID={child(screen)}
            style={styles.screen(screen)}
          >
            <View
              testID={child(`${screen}-card`)}
              style={styles.card(screen)}
            />
            <View
              testID={child(`${screen}-accent`)}
              style={styles.accent(screen)}
            />
          </View>
        ))}
      </View>
      <Text
        variant='caption'
        weight='medium'
        align='center'
      >
        {name}
      </Text>
    </Pressable>
  )
}
