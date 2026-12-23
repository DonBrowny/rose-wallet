import { themes, type ThemeName } from '@/theme/themes'
import { Text } from '@/ui/atoms/text/text'
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native'
import { styles } from './theme-option.styles'

export interface ThemeOptionProps {
  theme: ThemeName
  /** The theme the app is in. */
  selected?: boolean
  onPress?: () => void
  /** Draws the pressed state without a touch: for the gallery, to compare states side by side. */
  showPressed?: boolean
  /** The swatch gets `${testID}-swatch`, its bars `${testID}-card` and `${testID}-accent`. */
  testID?: string
  /** Layout only: flex, margins. */
  style?: StyleProp<ViewStyle>
}

/** One theme to choose in Settings (12): a small screen in its colours over its name. */
export function ThemeOption({
  theme,
  selected = false,
  onPress,
  showPressed = false,
  testID,
  style,
}: ThemeOptionProps) {
  const { name } = themes[theme]
  const child = (part: string) => (testID ? `${testID}-${part}` : undefined)

  return (
    <Pressable
      testID={testID}
      accessibilityRole='radio'
      accessibilityLabel={name}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.option(selected, pressed || showPressed), style]}
    >
      <View
        testID={child('swatch')}
        style={styles.swatch(theme)}
      >
        <View
          testID={child('card')}
          style={styles.card(theme)}
        />
        <View
          testID={child('accent')}
          style={styles.accent(theme)}
        />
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
