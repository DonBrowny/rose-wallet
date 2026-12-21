import { act, fireEvent, screen } from '@testing-library/react-native'
import { State } from 'react-native-gesture-handler'
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils'

const CARD_WIDTH = 350

/** Gives a SwipeCard its width, as layout does. */
export async function layOutCard(testID: string): Promise<void> {
  await fireEvent(screen.getByTestId(testID), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: CARD_WIDTH, height: 326 } },
  })
}

/** Drags a SwipeCard this far and lets it go. Specs only. */
export async function drag(testID: string, translationX: number, velocityX = 0): Promise<void> {
  await act(() =>
    fireGestureHandler(getByGestureTestId(`${testID}-pan`), [
      { state: State.BEGAN, translationX: 0 },
      { state: State.ACTIVE, translationX: 0 },
      { state: State.ACTIVE, translationX },
      { state: State.END, translationX, velocityX },
    ])
  )
}
