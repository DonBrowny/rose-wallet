import { applyChosenTheme } from '@/theme/active-theme'
import { themeNames } from '@/unistyles'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, Text } from 'react-native'
import { ReducedMotionConfig, ReduceMotion } from 'react-native-reanimated'
import StorybookUIRoot, { createStorybookUI, storyExists } from '../../.rnstorybook'
import { styles } from './gallery.styles'
import { readGalleryLink, selectionForLink, type GalleryLinkParams, type GallerySelection } from './gallery-link'
import { setGalleryTheme } from './theme-switch'

// The component gallery: on-device Storybook. Only the dev-only route `/gallery` loads this file.
// `story` and `theme` come from a deep link: `rosewallet://gallery?story=<storyId>&theme=<themeName>`.
// `still=1` is for the pixel tests: a sheet is there at once. Slid up, its dashed outlines came out some pixels different
// each time, because Android draws a path once and moves the picture of it (#232).
export function Gallery({ story, theme, still }: GalleryLinkParams) {
  useEffect(() => {
    // The theme switch changes the theme of the whole app. Put the app's own back on the way out.
    return applyChosenTheme
  }, [])

  const link = readGalleryLink({ story, theme }, { themeNames, storyExists })

  // The last link that selected something. A link with only unknown values keeps the story that is open.
  const [selection, setSelection] = useState<GallerySelection | undefined>(() => selectionForLink(link))
  const nextSelection = selectionForLink(link)
  if (nextSelection && nextSelection.key !== selection?.key) {
    setSelection(nextSelection)
  }

  const selectionKey = selection?.key
  const initialStoryId = selection?.initialStoryId
  // A new component for each link, so Storybook mounts again on the linked story with its sheets closed.
  const StorybookUI = useMemo(
    () => (selectionKey === undefined ? StorybookUIRoot : createStorybookUI(initialStoryId)),
    [selectionKey, initialStoryId]
  )

  const linkTheme = link.theme
  useEffect(() => {
    if (linkTheme) {
      setGalleryTheme(linkTheme)
    }
  }, [linkTheme, selectionKey])

  const problems = link.problems.join('\n')
  const [dismissedProblems, setDismissedProblems] = useState<string>()
  useEffect(() => {
    if (problems) {
      console.warn(`Gallery link: ${problems}`)
    }
  }, [problems])

  return (
    <>
      {still === '1' ? <ReducedMotionConfig mode={ReduceMotion.Always} /> : null}
      {/* Made in render on purpose: Storybook takes the story to open only when its UI is created. */}
      {/* eslint-disable-next-line react-hooks/static-components -- a new UI for each link, see StorybookUI above */}
      <StorybookUI />
      {problems && problems !== dismissedProblems ? (
        <Pressable
          testID='gallery-link-problem'
          accessibilityRole='alert'
          accessibilityHint='Tap to dismiss'
          onPress={() => setDismissedProblems(problems)}
          style={styles.problem}
        >
          <Text style={styles.problemTitle}>This gallery link was not followed in full</Text>
          <Text style={styles.problemText}>{problems}</Text>
          <Text style={styles.problemHint}>Tap to dismiss</Text>
        </Pressable>
      ) : null}
    </>
  )
}
