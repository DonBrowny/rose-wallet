import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import * as stories from './getting-started-card.stories'

const { Playground, NothingDone, FormatsDone, AllDone, Narrow, AllDoneNarrow } = composeStories(stories)

describe('GettingStartedCard', () => {
  it.each([
    ['nothing done', NothingDone, '0 of 2 done', ['0/2 reviewed', '0/2 added'], 0],
    ['one format reviewed, expenses done', Playground, '1 of 2 done', ['1/2 reviewed'], 1],
    ['formats done, one expense added', FormatsDone, '1 of 2 done', ['1/2 added'], 1],
  ])('counts the tasks: %s', async (_, Story, count, progress, done) => {
    await render(<Story />)

    expect(screen.getByText('Getting started')).toBeTruthy()
    expect(screen.getByText(count)).toBeTruthy()
    for (const text of progress) expect(screen.getByText(text)).toBeTruthy()
    expect(screen.queryAllByText('Done')).toHaveLength(done)
  })

  it('starts either task, in any order, and skips', async () => {
    const handlers = { onStartFormats: jest.fn(), onStartExpenses: jest.fn(), onSkip: jest.fn(), onClose: jest.fn() }
    await render(<NothingDone {...handlers} />)

    await fireEvent.press(screen.getByRole('button', { name: 'Start, Add 2 expenses' }))
    expect(handlers.onStartExpenses).toHaveBeenCalledTimes(1)
    expect(handlers.onStartFormats).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('button', { name: 'Start, Review 2 message formats' }))
    expect(handlers.onStartFormats).toHaveBeenCalledTimes(1)
    await fireEvent.press(screen.getByRole('button', { name: 'Skip tour' }))
    expect(handlers.onSkip).toHaveBeenCalledTimes(1)
    expect(handlers.onClose).not.toHaveBeenCalled()
  })

  it('is one line with Close once both are done', async () => {
    const onClose = jest.fn()
    await render(<AllDone onClose={onClose} />)

    expect(screen.getByText('All done!')).toBeTruthy()
    expect(screen.getByText('You are ready to start tracking your finances.')).toBeTruthy()
    expect(screen.queryByText('Getting started')).toBeNull()
    expect(screen.queryByText('Skip tour')).toBeNull()

    await fireEvent.press(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('has the edge of a selected card', async () => {
    await render(<Playground testID='card' />)

    expect(StyleSheet.flatten(screen.getByTestId('card').props.style)).toMatchObject({
      borderColor: light.colors.brandEdge,
      backgroundColor: light.colors.surface1,
    })
  })

  it.each([
    ['Narrow', Narrow],
    ['AllDoneNarrow', AllDoneNarrow],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.getAllByRole('button').length).toBeGreaterThan(0)
  })
})
