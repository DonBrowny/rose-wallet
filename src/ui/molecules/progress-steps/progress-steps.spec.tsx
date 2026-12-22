import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { ProgressSteps } from './progress-steps'
import * as stories from './progress-steps.stories'

const { Playground, Steps } = composeStories(stories)

const STEPS = [{ label: 'Reading' }, { label: 'Checking', detail: 'Comparing…' }, { label: 'Importing' }]

describe('ProgressSteps', () => {
  it('says which steps are done, running and to do, in a polite live region', async () => {
    await render(
      <ProgressSteps
        testID='steps'
        steps={STEPS}
        current={1}
      />
    )

    expect(screen.getByTestId('steps').props.accessibilityLiveRegion).toBe('polite')
    expect(screen.getByLabelText('Reading, done')).toBeTruthy()
    expect(screen.getByLabelText('Checking, in progress').props.accessibilityState).toEqual({ busy: true })
    expect(screen.getByLabelText('Importing, to do')).toBeTruthy()
  })

  it('shows the detail of the running step only, and draws steps to do in textSubtle', async () => {
    const { rerender } = await render(
      <ProgressSteps
        steps={STEPS}
        current={1}
      />
    )
    expect(screen.getByText('Comparing…', { includeHiddenElements: true })).toBeTruthy()
    expect(StyleSheet.flatten(screen.getByText('Importing', { includeHiddenElements: true }).props.style).color).toBe(
      light.colors.textSubtle
    )

    await rerender(
      <ProgressSteps
        steps={STEPS}
        current={2}
      />
    )
    expect(screen.queryByText('Comparing…', { includeHiddenElements: true })).toBeNull()
    expect(screen.getByLabelText('Checking, done')).toBeTruthy()
  })

  it.each([
    ['Playground', Playground],
    ['Steps', Steps],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)
    expect(screen.toJSON()).toBeTruthy()
  })
})
