import { light } from '@/theme/light'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { SectionLabel } from './section-label'
import * as stories from './section-label.stories'
import { ACTION_BLEED } from './section-label.styles'

const { Playground, Variants } = composeStories(stories)

describe('SectionLabel', () => {
  it('draws the title as a header in the label token, textSubtle', async () => {
    await render(<SectionLabel title='Recent' />)

    const title = screen.getByRole('header', { name: 'Recent' })
    expect(StyleSheet.flatten(title.props.style)).toMatchObject({
      fontSize: typography.label.fontSize,
      textTransform: 'uppercase',
      color: light.colors.textSubtle,
    })
  })

  it('has no button without an action', async () => {
    await render(
      <SectionLabel
        title='Month by month'
        actionLabel='See all'
      />
    )

    expect(screen.queryByRole('button')).toBeNull()
  })

  it('calls onAction from its text button', async () => {
    const onAction = jest.fn()
    await render(
      <SectionLabel
        title='Recent'
        actionLabel='See all 34'
        onAction={onAction}
      />
    )

    await fireEvent.press(screen.getByRole('button', { name: 'See all 34' }))

    expect(onAction).toHaveBeenCalledTimes(1)
  })

  it('keeps the row as high as the label: the 44 dp button gives back its extra height', async () => {
    await render(
      <SectionLabel
        testID='section'
        title='Recent'
        actionLabel='See all 34'
        onAction={jest.fn()}
      />
    )

    expect(ACTION_BLEED).toBe(-14)
    expect(StyleSheet.flatten(screen.getByTestId('section-action').props.style)).toMatchObject({
      minHeight: 44,
      marginVertical: ACTION_BLEED,
    })
  })

  it.each([
    ['Playground', Playground],
    ['Variants', Variants],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
