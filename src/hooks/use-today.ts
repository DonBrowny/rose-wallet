import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { AppState } from 'react-native'

/** The current date, read again each time the screen gets focus or the app comes back to the front. */
export function useToday(): Date {
  const [today, setToday] = useState(() => new Date())

  useFocusEffect(
    useCallback(() => {
      setToday(new Date())
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') setToday(new Date())
      })
      return () => subscription.remove()
    }, [])
  )

  return today
}
