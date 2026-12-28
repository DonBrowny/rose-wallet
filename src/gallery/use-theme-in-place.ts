import { useEffect, useState } from 'react'
import { useUnistyles } from 'react-native-unistyles'
import { setGalleryTheme, type GalleryThemeName } from './theme-switch'

/** Until Android and Unistyles have finished with a change of the theme. */
const SETTLE_TIME = 700

/**
 * Switches to the theme of a link, and says when its story can be drawn: once the theme is in place. A story that was
 * mounted before it was given the new theme while it was being drawn, and a dashed outline then came out 2 or 2.6 px
 * wide, by chance, which failed the pixel tests (#232).
 */
export function useThemeInPlace(theme: GalleryThemeName | undefined, link: string | undefined): boolean {
  const { rt } = useUnistyles()
  const isInPlace = theme === undefined || rt.themeName === theme
  // The link whose theme has settled.
  const [settled, setSettled] = useState<string>()

  useEffect(() => {
    if (theme) setGalleryTheme(theme)
  }, [theme, link])

  useEffect(() => {
    if (!isInPlace) return
    const timer = setTimeout(() => setSettled(link), SETTLE_TIME)
    return () => clearTimeout(timer)
  }, [isInPlace, link])

  return link === undefined || settled === link
}
