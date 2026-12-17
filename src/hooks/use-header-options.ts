import { NativeStackNavigationOptions } from '@react-navigation/native-stack'
import { useMemo } from 'react'
import { useUnistyles } from 'react-native-unistyles'

export function useHeaderOptions(headerShown: boolean = true) {
  const { theme } = useUnistyles()

  const headerOptions = useMemo(
    (): NativeStackNavigationOptions => ({
      headerStyle: {
        backgroundColor: theme.legacy.colors.surface,
      },
      headerTintColor: theme.legacy.colors.onSurface,
      headerTitleAlign: 'center',
      headerShown,
      headerBackVisible: true,
    }),
    [theme.legacy.colors.surface, theme.legacy.colors.onSurface, headerShown]
  )

  return headerOptions
}
