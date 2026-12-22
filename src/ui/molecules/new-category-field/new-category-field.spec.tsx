import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { NewCategoryField } from './new-category-field'
import * as stories from './new-category-field.stories'

const { Playground, States, WithPreview } = composeStories(stories)

const NAMES = ['Food & dining', 'Groceries', 'Transport', 'Bills']

async function renderField(value: string, extra: Partial<Parameters<typeof NewCategoryField>[0]> = {}) {
  const onCreate = jest.fn()
  const onUse = jest.fn()
  const onChangeText = jest.fn()
  await render(
    <NewCategoryField
      value={value}
      onChangeText={onChangeText}
      names={NAMES}
      onCreate={onCreate}
      onUse={onUse}
      {...extra}
    />
  )
  return { onCreate, onUse, onChangeText }
}

describe('NewCategoryField', () => {
  it('makes a new name, trimmed', async () => {
    const { onCreate, onUse } = await renderField(' Pets ')

    await fireEvent.press(screen.getByTestId('new-category-confirm'))

    expect(onCreate).toHaveBeenCalledWith('Pets')
    expect(onUse).not.toHaveBeenCalled()
    expect(screen.queryByTestId('new-category-match')).toBeNull()
  })

  it('offers a close match first, and still makes the new name on ✓', async () => {
    const { onCreate, onUse } = await renderField('Grocery')

    expect(screen.getByText('Groceries already exists.')).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'Use Groceries' }))
    expect(onUse).toHaveBeenCalledWith('Groceries')

    await fireEvent.press(screen.getByTestId('new-category-confirm'))
    expect(onCreate).toHaveBeenCalledWith('Grocery')
  })

  it('uses the existing category for its name in other capitals, and never makes a second', async () => {
    const { onCreate, onUse } = await renderField('GROCERIES')

    await fireEvent.press(screen.getByTestId('new-category-confirm'))
    await fireEvent(screen.getByTestId('new-category-input'), 'submitEditing')

    expect(onUse).toHaveBeenCalledWith('Groceries')
    expect(onCreate).not.toHaveBeenCalled()
  })

  it('cannot save an empty name', async () => {
    const { onCreate, onUse } = await renderField('   ')

    expect(screen.getByRole('button', { name: 'Create category' })).toBeDisabled()
    await fireEvent(screen.getByTestId('new-category-input'), 'submitEditing')
    expect(onCreate).not.toHaveBeenCalled()
    expect(onUse).not.toHaveBeenCalled()
  })

  it('stops at 20 characters and counts them', async () => {
    await renderField('Kids school uniforms')

    expect(screen.getByTestId('new-category-input').props.maxLength).toBe(20)
    expect(screen.getByText('20/20')).toBeTruthy()
  })

  it('shows the preview only while the name is new', async () => {
    const preview = { kind: 'letter', letter: 'D', slot: 2 } as const
    await renderField('Dairy', { preview })
    expect(
      screen.getByText('New categories get a letter and a free colour. Pick an icon later in Settings.')
    ).toBeTruthy()

    await screen.rerender(
      <NewCategoryField
        value='Groceries'
        onChangeText={jest.fn()}
        names={NAMES}
        onCreate={jest.fn()}
        onUse={jest.fn()}
        preview={preview}
      />
    )
    expect(screen.queryByTestId('new-category-preview')).toBeNull()
  })

  it.each([
    ['Playground', Playground],
    ['States', States],
    ['WithPreview', WithPreview],
  ])('renders the %s story', async (_name, Story) => {
    await render(<Story />)
    expect(screen.getAllByRole('button', { name: 'Create category' }).length).toBeGreaterThan(0)
  })
})
