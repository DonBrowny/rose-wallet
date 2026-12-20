import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import * as stories from './ways-in-card.stories'

const { Playground } = composeStories(stories)

describe('WaysInCard', () => {
  it.each([
    ['Scan your bank SMS', 'onScanMessages'],
    ['Type one in', 'onTypeExpense'],
    ['Import a statement', 'onImportStatement'],
  ])('"%s" calls only %s', async (title, name) => {
    const handlers = { onScanMessages: jest.fn(), onTypeExpense: jest.fn(), onImportStatement: jest.fn() }
    await render(<Playground {...handlers} />)

    await fireEvent.press(screen.getByRole('button', { name: new RegExp(`^${title}`) }))

    const called = Object.entries(handlers).filter(([, handler]) => handler.mock.calls.length > 0)
    expect(called.map(([key]) => key)).toEqual([name])
  })
})
