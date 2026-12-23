// Keep this import first: it sets up polyfills that must run before any other Storybook package loads.
import { view } from './storybook.requires'
import { theme, type InitialSelection } from '@storybook/react-native'
import { createMMKV } from 'react-native-mmkv'

// Its own MMKV file, so the gallery never writes to the app's storage.
const galleryStorage = createMMKV({ id: 'gallery' })

const storage = {
  getItem: async (key: string) => galleryStorage.getString(key) ?? null,
  setItem: async (key: string, value: string) => galleryStorage.set(key, value),
}

/**
 * A Storybook UI component that opens on `initialStoryId`, or else on the story that was open last.
 * Each call returns a new component, so React mounts it fresh: the story list and addon sheets start closed.
 */
export function createStorybookUI(initialStoryId?: string) {
  return view.getStorybookUI({
    storage,
    // Its own light look, whatever the app's theme: by itself it follows Android's light or dark, which the app sets.
    theme,
    initialSelection: initialStoryId as InitialSelection | undefined,
  })
}

/** Whether the story index has a story with this ID. */
export function storyExists(storyId: string): boolean {
  return Object.prototype.hasOwnProperty.call(view._storyIndex.entries, storyId)
}

const StorybookUIRoot = createStorybookUI()

export default StorybookUIRoot
