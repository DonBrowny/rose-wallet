import { useFocusEffect, useNavigation, type NativeStackNavigationProp } from 'expo-router'
import { useCallback, useRef } from 'react'

const SETTINGS = 'settings/index'

/**
 * For a screen of Settings that a link can open: puts Settings under it, so that Back, on the screen and Android's own,
 * leads there first. Opened from Settings, it is there already.
 */
export function useSettingsBelow(): void {
  const navigation = useNavigation<NativeStackNavigationProp<Record<string, object | undefined>>>()
  const isDone = useRef(false)

  // Not when it mounts: the state is then still the one from before it was opened.
  useFocusEffect(
    useCallback(() => {
      if (isDone.current) return
      isDone.current = true
      const state = navigation.getState()
      if (state.routes[state.index - 1]?.name === SETTINGS) return
      // The navigator gives it its key.
      const settings = { name: SETTINGS } as (typeof state.routes)[number]
      const routes = [...state.routes.slice(0, state.index), settings, ...state.routes.slice(state.index)]
      navigation.reset({ ...state, routes, index: state.index + 1 })
    }, [navigation])
  )
}
