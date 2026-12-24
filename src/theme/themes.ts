import { dark } from './dark'
import { extraDark } from './extra-dark'
import { light } from './light'

/** Every theme, in the order the Theme setting and the gallery show them. */
export const themes = { light, dark, extraDark }

export type ThemeName = keyof typeof themes

export const themeNames = Object.keys(themes) as ThemeName[]

/** The Theme setting that follows the phone, in Light or in Dark. */
export const SYSTEM = 'system'

export type ThemeChoice = typeof SYSTEM | ThemeName

export const themeChoices: readonly ThemeChoice[] = [SYSTEM, ...themeNames]

/** The name the user reads: "Extra dark". */
export function themeChoiceName(choice: ThemeChoice): string {
  return choice === SYSTEM ? 'System' : themes[choice].name
}
