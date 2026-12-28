import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { ActionPair } from './action-pair'
import { FIT_GROW, FIT_SHRINK } from './action-pair.styles'
import * as stories from './action-pair.stories'

const { Playground, Pairs, ScreenLabels } = composeStories(stories)

const { colors } = light

function buttonStyle(name: string) {
  return StyleSheet.flatten(screen.getByRole('button', { name }).props.style)
}

describe('ActionPair', () => {
  it('draws Cancel as secondary on the left and the action as primary on the right', async () => {
    await render(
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

  // Each button starts at its label's width and the two share the rest of the row equally, so a
  // long label gets room on either side (screens 06, 17, 38, 40 and 41 split the row differently).
  const fit = { flexGrow: FIT_GROW, flexShrink: FIT_SHRINK, flexBasis: 'auto' }

  it("starts each button at its label's width and shares the rest of the row equally", async () => {
    await render(
      <ActionPair
        secondary={{ label: 'Cancel' }}
        primary={{ label: 'Move to Groceries' }}
      />
    )

    expect(FIT_GROW).toBe(1)
    expect(FIT_SHRINK).toBe(1)
    expect(buttonStyle('Cancel')).toMatchObject(fit)
    expect(buttonStyle('Move to Groceries')).toMatchObject(fit)
    // No fixed share is left over from the weighted or even split.
    expect(buttonStyle('Cancel').flex).toBeUndefined()
    expect(buttonStyle('Move to Groceries').flex).toBeUndefined()
  })

  it('gives a long secondary label the same room as a long action (screens 40, 41)', async () => {
    await render(
      <ActionPair
        secondary={{ label: 'Choose another file' }}
        primary={{ label: 'Next' }}
      />
    )

    expect(buttonStyle('Choose another file')).toMatchObject(fit)
    expect(buttonStyle('Next')).toMatchObject(fit)
  })

  it('keeps the fit when the secondary button takes another kind', async () => {
    await render(
      <ActionPair
        secondary={{ label: 'Stop using', kind: 'danger' }}
        primary={{ label: 'Done' }}
      />
    )

    expect(buttonStyle('Stop using')).toMatchObject(fit)
    expect(buttonStyle('Done')).toMatchObject(fit)
  })

  it('keeps each label on one line, so a label that is too long ends in "…" and never wraps', async () => {
    await render(
      <ActionPair
        secondary={{ label: 'Not an expense' }}
        primary={{ label: 'Next example' }}
      />
    )

    expect(screen.getByText('Not an expense').props.numberOfLines).toBe(1)
    expect(screen.getByText('Next example').props.numberOfLines).toBe(1)
  })

  it('puts two labels too wide for the row one above the other only when asked to', async () => {
    const pair = { secondary: { label: 'Leave it deleted' }, primary: { label: 'Add as new' }, testID: 'pair' }
    await render(<ActionPair {...pair} />)
    expect(screen.getByTestId('pair')).toHaveStyle({ flexWrap: 'nowrap' })
    await screen.rerender(
      <ActionPair
        {...pair}
        wraps
      />
    )
    expect(screen.getByTestId('pair')).toHaveStyle({ flexWrap: 'wrap' })
  })

  it('takes the kind of each button', async () => {
    await render(
      <ActionPair
        secondary={{ label: 'Cancel' }}
        primary={{ label: 'Delete', kind: 'destructive' }}
      />
    )

    expect(buttonStyle('Delete')).toMatchObject({ backgroundColor: colors.actionDangerBg })
  })

  it('draws one button across the row when there is no secondary action', async () => {
    await render(<ActionPair primary={{ label: 'Save and import' }} />)

    expect(screen.getAllByRole('button')).toHaveLength(1)
    // A grow factor alone in the row: the button fills it.
    expect(buttonStyle('Save and import').flexGrow).toBeGreaterThan(0)
  })

  it('calls each button its own onPress', async () => {
    const onCancel = jest.fn()
    const onSave = jest.fn()
    await render(
      <ActionPair
        secondary={{ label: 'Cancel', onPress: onCancel }}
        primary={{ label: 'Save budget', onPress: onSave }}
      />
    )

    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Save budget' }))

    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(onSave).toHaveBeenCalledTimes(1)
  })

  it('renders the stories', async () => {
    await render(<Playground />)
    await fireEvent.press(screen.getByRole('button', { name: 'Save budget' }))
    expect(screen.getByText('Save budget · 1')).toBeTruthy()

    await render(<Pairs />)
    expect(screen.getByRole('button', { name: 'Delete' })).toBeTruthy()
  })

  it('shows the longest labels the screens use, every pair with the same fit', async () => {
    await render(<ScreenLabels />)

    expect(buttonStyle('Move to Groceries')).toMatchObject(fit)
    expect(buttonStyle('See December 2026')).toMatchObject(fit)
    expect(buttonStyle('Choose another file')).toMatchObject(fit)
    expect(screen.getByRole('button', { name: 'Undo import' })).toBeTruthy()
  })
})
