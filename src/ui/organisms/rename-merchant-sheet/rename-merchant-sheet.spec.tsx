import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import * as stories from './rename-merchant-sheet.stories'

const { Playground, Open, Unusable } = composeStories(stories)

const show = (story: React.ReactElement) => render(story, { wrapper: GestureHandlerRootView })
const field = () => screen.getByLabelText('Name')
const isSaveOff = () => screen.getByTestId('merchant-rename-save').props.accessibilityState.disabled

describe('RenameMerchantSheet', () => {
  it('starts with the name, says that it is still recognised, and has nothing to save yet', async () => {
    await show(<Open />)

    expect(field().props.value).toBe('SWIGGY INSTAMART')
    expect(screen.getByText('Messages and statements that say SWIGGY INSTAMART still go here.')).toBeTruthy()
    expect(isSaveOff()).toBe(true)
  })

  it('gives the trimmed name, and closes', async () => {
    const onRename = jest.fn()
    const onClose = jest.fn()
    await show(
      <Open
        onRename={onRename}
        onClose={onClose}
      />
    )

    await fireEvent.changeText(field(), '  Instamart ')
    await fireEvent.press(screen.getByTestId('merchant-rename-save'))

    expect(onRename).toHaveBeenCalledWith('Instamart')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('saves no empty name, and none that finds no merchant', async () => {
    const onRename = jest.fn()
    await show(<Unusable onRename={onRename} />)
    expect(screen.getByText('Rose can’t tell a merchant by this name.')).toBeTruthy()
    expect(isSaveOff()).toBe(true)

    await fireEvent.changeText(field(), ' ')
    expect(isSaveOff()).toBe(true)
    await fireEvent(field(), 'submitEditing')
    expect(onRename).not.toHaveBeenCalled()
  })

  it('forgets what was typed on Cancel', async () => {
    await show(<Playground />)
    await fireEvent.press(screen.getByRole('button', { name: 'Rename' }))
    await fireEvent.changeText(field(), 'Instamart')
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Rename' }))
    expect(field().props.value).toBe('SWIGGY INSTAMART')
  })
})
