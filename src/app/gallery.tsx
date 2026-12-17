import { Redirect } from 'expo-router'

// Dev only. Metro hides this file from a release build (see `metro.config.js`), so the route does not exist there.
// `__DEV__` is a second guard: when it is false, Metro removes the require and the route only redirects home.
// An `import` would always be bundled.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Gallery = __DEV__ ? require('@/gallery/gallery').Gallery : null

export default function GalleryRoute() {
  if (!Gallery) {
    return <Redirect href='/' />
  }

  return <Gallery />
}
