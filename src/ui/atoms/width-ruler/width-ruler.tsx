import { measureNow } from '@/utils/layout/measure-now'
import { useLayoutEffect, useRef, type ComponentRef, type ReactNode } from 'react'
import { View } from 'react-native'
import { styles } from './width-ruler.styles'

export interface WidthRulerProps {
  /** What to measure, such as a Text: drawn as it would be, but never seen, touched or read. */
  children: ReactNode
  /** Called with its width before the first frame is drawn, and again whenever it may have changed. */
  onWidth: (width: number) => void
  testID?: string
}

/**
 * Measures how wide something wants to be, whatever room there is: to know whether a text fits before it is shown.
 * It follows the theme's font and the phone's text size, and takes no place in the layout, so what is made of the
 * width cannot change it: no measuring loop. Its parent is the box it is placed in.
 */
export function WidthRuler({ children, onWidth, testID }: WidthRulerProps) {
  const ref = useRef<ComponentRef<typeof View>>(null)

  // After every render, as the children may be others. onLayout follows what changes without one: the theme's font.
  useLayoutEffect(() => {
    measureNow(ref.current, ({ width }) => onWidth(width))
  })

  return (
    <View
      pointerEvents='none'
      importantForAccessibility='no-hide-descendants'
      style={styles.ruler}
    >
      <View
        ref={ref}
        testID={testID}
        onLayout={(event) => onWidth(event.nativeEvent.layout.width)}
      >
        {children}
      </View>
    </View>
  )
}
