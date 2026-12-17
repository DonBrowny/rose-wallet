// Keep this import first: it sets up polyfills that must run before any other Storybook package loads.
import { view } from './storybook.requires'
import { createMMKV } from 'react-native-mmkv'

// Its own MMKV file, so the gallery never writes to the app's storage.
const galleryStorage = createMMKV({ id: 'gallery' })

const StorybookUIRoot = view.getStorybookUI({
  storage: {
    getItem: async (key) => galleryStorage.getString(key) ?? null,
    setItem: async (key, value) => galleryStorage.set(key, value),
  },
})

export default StorybookUIRoot
