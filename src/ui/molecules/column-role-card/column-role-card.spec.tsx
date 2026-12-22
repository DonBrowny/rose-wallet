import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { ColumnRoleCard } from './column-role-card'
import * as stories from './column-role-card.stories'

const { Playground, States } = composeStories(stories)

describe('ColumnRoleCard', () => {
  it('shows the column, its values and the role, and opens the role sheet from its button', async () => {
    const onChangeRole = jest.fn()
    await render(
      <ColumnRoleCard
        testID='card'
        header='Dr Amount'
        samples={['180.00', '640.00']}
        role='debit'
        detected
        onChangeRole={onChangeRole}
      />
    )

    expect(screen.getByText('180.00 · 640.00')).toBeTruthy()
    expect(screen.getByText('Detected')).toBeTruthy()
    expect(screen.getByText('Debit · out')).toBeTruthy()
    expect(StyleSheet.flatten(screen.getByTestId('card').props.style)).toMatchObject({
      borderStyle: 'solid',
      borderColor: light.colors.brandEdge,
    })
    const button = screen.getByRole('button', { name: 'Dr Amount: Debit · money out. Change' })
    expect(StyleSheet.flatten(button.props.style)).toMatchObject({ height: 44, width: 150 })
    await fireEvent.press(button)
    expect(onChangeRole).toHaveBeenCalled()
  })

  it('draws a Not used column dashed and muted, without the Detected tag', async () => {
    await render(
      <ColumnRoleCard
        testID='card'
        header='Balance'
        samples={[]}
        role='none'
        detected
        onChangeRole={() => {}}
      />
    )

    expect(StyleSheet.flatten(screen.getByTestId('card').props.style)).toMatchObject({
      borderStyle: 'dashed',
      borderColor: light.colors.lineDefault,
    })
    expect(screen.getByText('No values')).toBeTruthy()
    expect(screen.queryByText('Detected')).toBeNull()
    expect(screen.getByRole('button', { name: 'Balance: not used. Change' })).toBeTruthy()
  })

  it('renders its stories', async () => {
    await render(<Playground />)
    expect(screen.getByText('Posting Date')).toBeTruthy()
    await render(<States />)
    expect(screen.getByText('Credits end with')).toBeTruthy()
  })
})
