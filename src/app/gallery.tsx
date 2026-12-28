import { Redirect, useLocalSearchParams } from 'expo-router'

// Dev only. Metro hides this file from a release build (see `metro.config.js`), so the route does not exist there.
// `__DEV__` is a second guard: when it is false, Metro removes the require and the route only redirects home.
// An `import` would always be bundled.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Gallery = __DEV__ ? require('@/gallery/gallery').Gallery : null

// `rosewallet://gallery?story=<storyId>&theme=<themeName>` opens a story in a theme; both params are optional.
// `still=1` draws without animations, for the pixel tests.
// A link that arrives while the gallery is open changes these params on the same screen.
export default function GalleryRoute() {
  const { story, theme, still } = useLocalSearchParams<{ story?: string; theme?: string; still?: string }>()

  if (!Gallery) {
    return <Redirect href='/' />
  }

  return (
    <Gallery
      story={story}
      theme={theme}
      still={still}
    />
  )
}
