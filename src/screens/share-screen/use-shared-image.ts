import { getSharedImage, onShareEvent, type SharedImage } from '@/services/share/rose-share'
import { useEffect, useState } from 'react'

/** The share the window is about: null until its image is in the cache. Another share takes its place. */
export function useSharedImage(): SharedImage | null {
  const [share, setShare] = useState<SharedImage | null>(null)

  useEffect(() => {
    let isMounted = true
    const read = () =>
      getSharedImage().then(
        (image) => {
          if (isMounted) setShare(image)
        },
        // The window has gone.
        () => {}
      )
    const stop = onShareEvent('onShare', read)
    read()
    return () => {
      isMounted = false
      stop()
    }
  }, [])

  return share
}
