import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import * as stories from './checklist-task.stories'

const { Playground, States } = composeStories(stories)

describe('ChecklistTask', () => {
  it('shows how far a task is, and a Start button that says what it starts', async () => {
    const onStart = jest.fn()
    await render(
      <Playground
        testID='task'
        onStart={onStart}
      />
    )

    expect(screen.getByText('1/2 reviewed')).toBeTruthy()
    expect(screen.queryByText('Done')).toBeNull()
    expect(StyleSheet.flatten(screen.getByTestId('task-mark').props.style).borderColor).toBe(light.colors.lineStrong)

    await fireEvent.press(screen.getByRole('button', { name: 'Start, Review 2 message formats' }))
    expect(onStart).toHaveBeenCalledTimes(1)
  })

  it('strikes a finished task through, with Done in place of Start', async () => {
    await render(<Playground done />)

    expect(screen.getByLabelText('Review 2 message formats, Done')).toBeTruthy()
    expect(StyleSheet.flatten(screen.getByText('Review 2 message formats').props.style)).toMatchObject({
      textDecorationLine: 'line-through',
      color: light.colors.textMuted,
    })
    expect(screen.queryByText('1/2 reviewed')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('renders every state', async () => {
    await render(<States />)

    expect(screen.getAllByRole('button')).toHaveLength(2)
    expect(screen.getByText('Done')).toBeTruthy()
  })
})
