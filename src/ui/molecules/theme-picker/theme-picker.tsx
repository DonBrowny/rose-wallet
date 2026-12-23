import { themeNames, type ThemeName } from '@/theme/themes'
import { Icon } from '@/ui/atoms/icon/icon'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import { ThemeOption } from '@/ui/atoms/theme-option/theme-option'
import { Palette } from 'lucide-react-native'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { styles, THEME_PICKER_ICON_SIZE } from './theme-picker.styles'

export interface ThemePickerProps {
  /** The theme the app is in. */
  value: ThemeName
  onChange: (theme: ThemeName) => void
  /** Each option gets `${testID}-${theme}`: `theme-extraDark`. */
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

/** The Theme setting (12): a card with one option for each theme, side by side. */
export function ThemePicker({ value, onChange, testID, style }: ThemePickerProps) {
  return (
    <Surface
      testID={testID}
      style={[styles.card, style]}
    >
      <View style={styles.head}>
        <Icon
          icon={Palette}
          color='brandLink'
          size={THEME_PICKER_ICON_SIZE}
        />
        <View style={styles.words}>
          <Text weight='medium'>Theme</Text>
          <Text
            variant='meta'
            tone='subtle'
            style={styles.subtitle}
          >
            Changes every screen at once
          </Text>
        </View>
      </View>
      <View
        accessibilityRole='radiogroup'
        accessibilityLabel='Theme'
        style={styles.options}
      >
        {themeNames.map((theme) => (
          <ThemeOption
            key={theme}
            testID={testID ? `${testID}-${theme}` : undefined}
            theme={theme}
            selected={theme === value}
            onPress={() => onChange(theme)}
            style={styles.option}
          />
        ))}
      </View>
    </Surface>
  )
}
