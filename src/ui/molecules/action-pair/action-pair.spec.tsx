import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { ActionPair } from './action-pair'
import * as stories from './action-pair.stories'

const { Playground, Pairs } = composeStories(stories)

const { colors } = light

function buttonStyle(name: string) {
  return StyleSheet.flatten(screen.getByRole('button', { name }).props.style)
}

describe('ActionPair', () => {
  it('draws Cancel as secondary on the left and the action as primary on the right, sharing the row', () => {
    render(
      <ActionPair
        secondary={{ label: 'Cancel' }}
        primary={{ label: 'Save budget' }}
      />
    )

    const [left, right] = screen.getAllByRole('button')
    expect(left).toBe(screen.getByRole('button', { name: 'Cancel' }))
    expect(right).toBe(screen.getByRole('button', { name: 'Save budget' }))
    expect(buttonStyle('Cancel')).toMatchObject({ flex: 1, backgroundColor: colors.actionSecondaryBg })
    expect(buttonStyle('Save budget')).toMatchObject({ flex: 1, backgroundColor: colors.actionPrimaryBg })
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
    expect(buttonStyle('Save and import')).toMatchObject({ flex: 1 })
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
})
