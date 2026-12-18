import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { ActionPair } from './action-pair'
import { PRIMARY_SHARE, SECONDARY_SHARE } from './action-pair.styles'
import * as stories from './action-pair.stories'

const { Playground, Pairs, ScreenLabels } = composeStories(stories)

const { colors } = light

function buttonStyle(name: string) {
  return StyleSheet.flatten(screen.getByRole('button', { name }).props.style)
}

describe('ActionPair', () => {
  it('draws Cancel as secondary on the left and the action as primary on the right', () => {
    render(
      <ActionPair
        secondary={{ label: 'Cancel' }}
        primary={{ label: 'Save budget' }}
      />
    )

    const [left, right] = screen.getAllByRole('button')
    expect(left).toBe(screen.getByRole('button', { name: 'Cancel' }))
    expect(right).toBe(screen.getByRole('button', { name: 'Save budget' }))
    expect(buttonStyle('Cancel')).toMatchObject({ backgroundColor: colors.actionSecondaryBg })
    expect(buttonStyle('Save budget')).toMatchObject({ backgroundColor: colors.actionPrimaryBg })
  })

  it("gives the action 1.3 of the row for the secondary button's 1, as screen 06 draws it", () => {
    render(
      <ActionPair
        secondary={{ label: 'Cancel' }}
        primary={{ label: 'Move to Groceries' }}
      />
    )

    expect(PRIMARY_SHARE.weighted).toBe(1.3)
    expect(SECONDARY_SHARE).toBe(1)
    expect(buttonStyle('Cancel')).toMatchObject({ flex: SECONDARY_SHARE })
    expect(buttonStyle('Move to Groceries')).toMatchObject({ flex: PRIMARY_SHARE.weighted })
  })

  it("splits the row evenly with split='even', for a long secondary label (screens 40, 41)", () => {
    render(
      <ActionPair
        split='even'
        secondary={{ label: 'Choose another file' }}
        primary={{ label: 'Next' }}
      />
    )

    expect(buttonStyle('Choose another file')).toMatchObject({ flex: 1 })
    expect(buttonStyle('Next')).toMatchObject({ flex: 1 })
  })

  it('keeps the split when the secondary button takes another kind', () => {
    render(
      <ActionPair
        secondary={{ label: 'Stop using', kind: 'danger' }}
        primary={{ label: 'Done' }}
      />
    )

    expect(buttonStyle('Stop using')).toMatchObject({ flex: SECONDARY_SHARE })
    expect(buttonStyle('Done')).toMatchObject({ flex: PRIMARY_SHARE.weighted })
  })

  it('takes the kind of each button', () => {
    render(
      <ActionPair
        secondary={{ label: 'Cancel' }}
        primary={{ label: 'Delete', kind: 'destructive' }}
      />
    )

    expect(buttonStyle('Delete')).toMatchObject({ backgroundColor: colors.actionDangerBg })
  })

  it('draws one button across the row when there is no secondary action', () => {
    render(<ActionPair primary={{ label: 'Save and import' }} />)

    expect(screen.getAllByRole('button')).toHaveLength(1)
    // A grow factor alone in the row: the button fills it.
    expect(buttonStyle('Save and import').flex).toBeGreaterThan(0)
  })

  it('calls each button its own onPress', () => {
    const onCancel = jest.fn()
    const onSave = jest.fn()
    render(
      <ActionPair
        secondary={{ label: 'Cancel', onPress: onCancel }}
        primary={{ label: 'Save budget', onPress: onSave }}
      />
    )

    fireEvent.press(screen.getByRole('button', { name: 'Cancel' }))
    fireEvent.press(screen.getByRole('button', { name: 'Save budget' }))

    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(onSave).toHaveBeenCalledTimes(1)
  })

  it('renders the stories', () => {
    render(<Playground />)
    fireEvent.press(screen.getByRole('button', { name: 'Save budget' }))
    expect(screen.getByText('Save budget · 1')).toBeTruthy()

    render(<Pairs />)
    expect(screen.getByRole('button', { name: 'Delete' })).toBeTruthy()
  })

  it('shows the longest labels the screens use, with the long action beside Cancel', () => {
    render(<ScreenLabels />)

    expect(buttonStyle('Move to Groceries')).toMatchObject({ flex: PRIMARY_SHARE.weighted })
    expect(buttonStyle('Choose another file')).toMatchObject({ flex: 1 })
    expect(screen.getByRole('button', { name: 'Undo import' })).toBeTruthy()
  })
})
