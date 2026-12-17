import { themeNames } from '@/unistyles'
import { ReactNode } from 'react'
import { Pressable, Text, View } from 'react-native'
import { UnistylesRuntime, useUnistyles } from 'react-native-unistyles'
import { styles } from './theme-switch.styles'

interface ThemeSwitchProps {
  children: ReactNode
}

// Wraps every story: one button for each registered theme, then the story on that theme's background.
export function ThemeSwitch({ children }: ThemeSwitchProps) {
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
              accessibilityRole='radio'
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${name} theme`}
              onPress={() => UnistylesRuntime.setTheme(name)}
              style={styles.option(isSelected)}
            >
              <Text style={styles.optionLabel(isSelected)}>{name}</Text>
            </Pressable>
          )
        })}
      </View>
      <View style={styles.canvas}>{children}</View>
    </View>
  )
}
