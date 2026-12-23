import { dark } from './dark'
import { extraDark } from './extra-dark'
import { light } from './light'

/** Every theme, in the order the Theme setting and the gallery show them. */
export const themes = { light, dark, extraDark }

export type ThemeName = keyof typeof themes

export const themeNames = Object.keys(themes) as ThemeName[]
