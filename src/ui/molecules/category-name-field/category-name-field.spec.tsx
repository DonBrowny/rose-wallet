import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { CategoryNameField, type CategoryNameFieldProps } from './category-name-field'
import * as stories from './category-name-field.stories'

const { Playground, HomeStrip, Import } = composeStories(stories)

const NAMES = ['Food & dining', 'Groceries', 'Transport', 'Bills']

async function renderField(value: string, extra: Partial<CategoryNameFieldProps> = {}) {
  const onCreate = jest.fn()
  const onUse = jest.fn()
  await render(
    <CategoryNameField
      value={value}
      onChangeText={jest.fn()}
      names={NAMES}
      onCreate={onCreate}
      onUse={onUse}
      {...extra}
    />
  )
  return { onCreate, onUse }
}

function addStyle() {
  return StyleSheet.flatten(screen.getByTestId('category-name-add').props.style)
}

describe('CategoryNameField', () => {
  it('makes a new name, trimmed, from + or the keyboard', async () => {
    const { onCreate } = await renderField(' Stationery ')

    await fireEvent.press(screen.getByRole('button', { name: 'Add category' }))
    await fireEvent(screen.getByTestId('category-name-input'), 'submitEditing')

    expect(onCreate).toHaveBeenNthCalledWith(1, 'Stationery')
    expect(onCreate).toHaveBeenNthCalledWith(2, 'Stationery')
    expect(addStyle().backgroundColor).toBe(light.colors.actionPrimaryBg)
  })

  it('cannot add an empty name, and draws + secondary', async () => {
    const { onCreate } = await renderField('  ')

    expect(screen.getByRole('button', { name: 'Add category' })).toBeDisabled()
    await fireEvent(screen.getByTestId('category-name-input'), 'submitEditing')
    expect(onCreate).not.toHaveBeenCalled()
    expect(addStyle()).toMatchObject({
      backgroundColor: light.colors.actionSecondaryBg,
      borderColor: light.colors.actionSecondaryBorder,
    })
  })

  it('offers a close match as you type, in place of the hint', async () => {
    const hint = (name: string) => `Tap + to add “${name}”`
    const { onUse, onCreate } = await renderField('Bill', { hint })

    expect(screen.queryByText('Tap + to add “Bill”')).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Use Bills' }))
    expect(onUse).toHaveBeenCalledWith('Bills')

    await fireEvent.press(screen.getByRole('button', { name: 'Add category' }))
    expect(onCreate).toHaveBeenCalledWith('Bill')
  })

  it('uses the existing category for its name in other capitals, and never makes a second', async () => {
    const { onUse, onCreate } = await renderField('transport')

    await fireEvent.press(screen.getByRole('button', { name: 'Add category' }))

    expect(onUse).toHaveBeenCalledWith('Transport')
    expect(onCreate).not.toHaveBeenCalled()
  })

  it('shows the hint for a new name', async () => {
    await renderField('Stationery', { hint: (name) => `Tap + to add “${name}”` })

    expect(screen.getByText('Tap + to add “Stationery”')).toBeTruthy()
  })

  it('stops at 20 characters', async () => {
    await renderField('')

    expect(screen.getByTestId('category-name-input').props.maxLength).toBe(20)
  })

  it('takes no input while disabled', async () => {
    const { onCreate } = await renderField('Stationery', { disabled: true })

    expect(screen.getByRole('button', { name: 'Add category' })).toBeDisabled()
    await fireEvent(screen.getByTestId('category-name-input'), 'submitEditing')
    expect(onCreate).not.toHaveBeenCalled()
  })

  it('lines + up with the field under a label', async () => {
    await renderField('', { label: 'Add your own' })

    expect(screen.getByText('Add your own')).toBeTruthy()
    expect(addStyle().marginTop).toBe(light.typography.label.lineHeight + 7)
  })

  it.each([
    ['Playground', Playground],
    ['HomeStrip', HomeStrip],
    ['Import', Import],
  ])('renders the %s story', async (_name, Story) => {
    await render(<Story />)
    expect(screen.getAllByRole('button', { name: 'Add category' }).length).toBeGreaterThan(0)
  })
})
