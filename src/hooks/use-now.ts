import { useEffect, useState } from 'react'
import { AppState } from 'react-native'

const MINUTE = 60_000

/** The current time, read again as each minute starts and when the app comes back to the front. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const untilNextMinute = () => MINUTE - (Date.now() % MINUTE)
    let timer = setTimeout(read, untilNextMinute())

    function read() {
      clearTimeout(timer)
      setNow(new Date())
      timer = setTimeout(read, untilNextMinute())
    }

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') read()
    })
    return () => {
      clearTimeout(timer)
      subscription.remove()
    }
  }, [])

  return now
}
