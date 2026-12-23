import { useState } from 'react'
import { View } from 'react-native'
import { useToastInset } from './toast-host'

/**
 * Put it last in scrolling content that ends in something to tap, on a screen with no footer. Once a toast shows, the
 * end of the content can be scrolled clear of it. Nothing the user sees moves: the room is added below the content, and
 * it stays when the toast goes, because taking it away would pull down a screen scrolled to its end.
 */
export function ToastRoom() {
  const inset = useToastInset()
  const [room, setRoom] = useState(0)
  if (inset > room) setRoom(inset)
  if (room === 0) return null

  return (
    <View
      testID='toast-room'
      style={{ height: room }}
    />
  )
}
