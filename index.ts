import 'expo-router/entry'
import { UnistylesRuntime } from 'react-native-unistyles'
import { paintSystem } from './src/theme/paint-system'
import './src/unistyles'

// Before the first screen is drawn. ThemeRoot does it again when the theme changes.
paintSystem(UnistylesRuntime.getTheme(), { followsPhone: UnistylesRuntime.hasAdaptiveThemes })
