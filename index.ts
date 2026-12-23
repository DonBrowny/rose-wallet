import 'expo-router/entry'
import { savedTheme } from './src/theme/saved-theme'
import { paintSystem } from './src/theme/paint-system'
import { themes } from './src/theme/themes'
import './src/unistyles'

// Before the first screen is drawn. ThemeRoot does it again when the theme changes.
paintSystem(themes[savedTheme()])
