// Reads a deep link to the gallery: `rosewallet://gallery?story=<storyId>&theme=<themeName>`.
// Both parameters are optional. Plain functions, so they can be tested without Storybook.

/** The search params of the `/gallery` route, as Expo Router gives them. */
export interface GalleryLinkParams {
  story?: string | string[]
  theme?: string | string[]
  /** "1": nothing in the story moves. */
  still?: string | string[]
}

export interface GalleryLink<Theme extends string> {
  /** The story to open. Undefined: keep the story that is open. */
  storyId?: string
  /** The theme to switch to. Undefined: keep the current theme. */
  theme?: Theme
  /** What is wrong with the link, to show in the gallery. Empty when the link is fine. */
  problems: string[]
}

export interface GalleryLinkContext<Theme extends string> {
  themeNames: readonly Theme[]
  storyExists: (storyId: string) => boolean
}

/** What the gallery shows for a link: the Storybook UI to mount, and the story it opens on. */
export interface GallerySelection {
  /** Changes for each link that selects something, so the Storybook UI mounts again with its sheets closed. */
  key: string
  /** The story to open. Undefined: the story that was open last. */
  initialStoryId?: string
}

// A repeated param comes as an array; the last one wins, as in a URL that is built up by appending.
function lastValue(value: string | string[] | undefined): string | undefined {
  const single = Array.isArray(value) ? value[value.length - 1] : value
  const trimmed = single?.trim()

  return trimmed ? trimmed : undefined
}

function isThemeName<Theme extends string>(value: string, themeNames: readonly Theme[]): value is Theme {
  return (themeNames as readonly string[]).includes(value)
}

/** Checks the link's story and theme. A value that is not known is left out and named in `problems`. */
export function readGalleryLink<Theme extends string>(
  params: GalleryLinkParams,
  { themeNames, storyExists }: GalleryLinkContext<Theme>
): GalleryLink<Theme> {
  const story = lastValue(params.story)
  const theme = lastValue(params.theme)
  const link: GalleryLink<Theme> = { problems: [] }

  if (story !== undefined) {
    if (storyExists(story)) {
      link.storyId = story
    } else {
      link.problems.push(`No story with the ID "${story}". List the IDs with: pnpm gallery:stories`)
    }
  }

  if (theme !== undefined) {
    if (isThemeName(theme, themeNames)) {
      link.theme = theme
    } else {
      link.problems.push(`No theme named "${theme}". Themes: ${themeNames.join(', ')}.`)
    }
  }

  return link
}

/**
 * The Storybook UI to show for a link. Undefined when the link selects nothing (a plain `rosewallet://gallery`,
 * or only unknown values): the gallery then keeps the UI it has.
 */
export function selectionForLink<Theme extends string>(link: GalleryLink<Theme>): GallerySelection | undefined {
  if (link.storyId === undefined && link.theme === undefined) {
    return undefined
  }

  return {
    key: `${link.storyId ?? ''}|${link.theme ?? ''}`,
    initialStoryId: link.storyId,
  }
}

/** The `testID` of the canvas once a given story has rendered in a given theme. Maestro waits for it. */
export function storyRenderedTestId(storyId: string, themeName: string): string {
  return `gallery-story:${storyId}:${themeName}`
}
