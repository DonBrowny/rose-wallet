import { drag, layOutCard } from '@/test-utils/swipe'
import { composeStories } from '@storybook/react'
import { act, render, screen, waitFor } from '@testing-library/react-native'
import { createRef } from 'react'
import { StyleSheet, Text } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { stampOpacity, SwipeCard, type SwipeCardHandle } from './swipe-card'
import * as stories from './swipe-card.stories'

const { Playground } = composeStories(stories)

const wait = (ms: number) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))
const position = () => {
  const { transform } = StyleSheet.flatten(screen.getByTestId('swipe-card').props.style)
  return transform[0].translateX as number
}

async function renderCard(onLeave = jest.fn(async () => true), canLeave?: () => Promise<boolean>) {
  const ref = createRef<SwipeCardHandle>()
  await render(
    <SwipeCard
      ref={ref}
      canLeave={canLeave}
      onLeave={onLeave}
    >
      <Text>A spend</Text>
    </SwipeCard>,
    { wrapper: GestureHandlerRootView }
  )
  await layOutCard('swipe-card')
  return { onLeave, leave: (kind: 'add' | 'skip') => act(() => ref.current?.leave(kind)) }
}

describe('stampOpacity', () => {
  it('shows the stamp of what a drag will do, fully once it is far enough to count', () => {
    // 350 wide: a swipe counts from 105.
    expect([stampOpacity(52.5, 350, 'add'), stampOpacity(52.5, 350, 'skip')]).toEqual([0.5, 0])
    expect([stampOpacity(200, 350, 'add'), stampOpacity(-105, 350, 'skip')]).toEqual([1, 1])
    expect(stampOpacity(-200, 350, 'add')).toBe(0)
    expect(stampOpacity(0, 350, 'add')).toBe(0)
    expect(stampOpacity(100, 0, 'add')).toBe(0)
  })
})

describe('SwipeCard', () => {
  it.each([
    ['right', 200, 0, 'add'],
    ['left', -200, 0, 'skip'],
    ['right, short but fast', 60, 1200, 'add'],
    ['left, short but fast', -60, -1200, 'skip'],
  ])('leaves when swiped %s', async (_, distance, velocity, kind) => {
    const { onLeave } = await renderCard()
    await drag('swipe-card', distance, velocity)
    await waitFor(() => expect(onLeave).toHaveBeenCalledWith(kind))
  })

  it.each([
    ['a short drag', 60, 0],
    ['a throw back to the middle', 60, -1200],
  ])('stays after %s', async (_, distance, velocity) => {
    const { onLeave } = await renderCard()
    await drag('swipe-card', distance, velocity)
    await wait(400)
    expect(onLeave).not.toHaveBeenCalled()
    expect(position()).toBe(0)
  })

  it.each(['add', 'skip'] as const)('leaves the same way when asked to %s, once', async (kind) => {
    const { onLeave, leave } = await renderCard()
    await leave(kind)
    await leave(kind)
    await waitFor(() => expect(onLeave).toHaveBeenCalledWith(kind))
    await wait(300)
    expect(onLeave).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['its button', (leave: (kind: 'add') => Promise<void>) => leave('add')],
    ['a swipe', () => drag('swipe-card', 200)],
  ])('stays when it may not leave, by %s, and can be asked again', async (_, go) => {
    const canLeave = jest.fn(async () => false)
    const { onLeave, leave } = await renderCard(undefined, canLeave)
    await go(leave)
    await wait(400)
    expect(canLeave).toHaveBeenCalledWith('add')
    expect(position()).toBe(0)
    expect(onLeave).not.toHaveBeenCalled()

    canLeave.mockResolvedValue(true)
    await go(leave)
    await waitFor(() => expect(onLeave).toHaveBeenCalledTimes(1))
  })

  it('comes back when it was not taken, and can be swiped again', async () => {
    const { onLeave, leave } = await renderCard(jest.fn(async () => false))
    await leave('add')
    await waitFor(() => expect(onLeave).toHaveBeenCalledTimes(1))
    await wait(400)
    expect(position()).toBe(0)

    await drag('swipe-card', -200)
    await waitFor(() => expect(onLeave).toHaveBeenCalledWith('skip'))
  })

  it('keeps the stamps from TalkBack, and hidden until the card is dragged', async () => {
    await renderCard()
    for (const stamp of ['swipe-card-add', 'swipe-card-skip']) {
      expect(StyleSheet.flatten(screen.getByTestId(stamp, { includeHiddenElements: true }).props.style).opacity).toBe(0)
    }
    expect(screen.queryByText('Add')).toBeNull()
    expect(screen.getByText('Add', { includeHiddenElements: true })).toBeTruthy()
    expect(screen.getByText('Skip', { includeHiddenElements: true })).toBeTruthy()
  })

  it('shows the next card in the story', async () => {
    await render(<Playground />, { wrapper: GestureHandlerRootView })
    await layOutCard('swipe-card')
    await drag('swipe-card', 200)
    await waitFor(() => expect(screen.getByText('Apollo Pharmacy')).toBeTruthy())
  })
})
