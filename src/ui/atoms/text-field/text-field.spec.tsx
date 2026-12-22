import { getByHostType, getIcon, queryAllByHostType } from '@/test-utils/host-queries'
import { light } from '@/theme/light'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { LockKeyhole } from 'lucide-react-native'
import { createRef, useState } from 'react'
import { StyleSheet, TextInput, View } from 'react-native'
import { TextField, type TextFieldHandle, type TextFieldProps } from './text-field'
import * as stories from './text-field.stories'

const { Playground, States, Focused, ErrorMessage, Disabled, LeadingIcon, Hint } = composeStories(stories)

const theme = light

function input() {
  return getByHostType('TextInput')
}

// The field's frame: the parent of the input, or of the icon and the input.
function frameStyle() {
  return StyleSheet.flatten(input().parent!.props.style)
}

// The sheet's own inputs: the Jest mock of BottomSheetTextInput (jest-setup.js) marks its TextInput.
function sheetInputs() {
  return queryAllByHostType('TextInput').filter((node) => node.props.testOnly_bottomSheetTextInput)
}

function Controlled(props: Omit<TextFieldProps, 'value' | 'onChangeText'>) {
  const [value, setValue] = useState('')

  return (
    <TextField
      {...props}
      value={value}
      onChangeText={setValue}
    />
  )
}

describe('TextField', () => {
  it('draws a 48 high field: surface2, a 1 px lineStrong edge, md corners, 14 padding', async () => {
    await render(
      <TextField
        label='Merchant'
        value=''
      />
    )

    expect(frameStyle()).toMatchObject({
      height: 48,
      paddingHorizontal: 14,
      borderWidth: 1,
      borderColor: theme.colors.lineStrong,
      borderRadius: theme.radius.md,
      backgroundColor: theme.colors.surface2,
    })
  })

  it('writes the input in the body style, in textPrimary, with a textSubtle placeholder', async () => {
    await render(
      <TextField
        value=''
        placeholder='e.g. Blue Tokai'
      />
    )

    const field = input()
    expect(StyleSheet.flatten(field.props.style)).toMatchObject({
      fontFamily: theme.fonts.body[theme.fonts.bodyWeight],
      fontSize: typography.body.fontSize,
      color: theme.colors.textPrimary,
    })
    expect(field.props.placeholder).toBe('e.g. Blue Tokai')
    expect(field.props.placeholderTextColor).toBe(theme.colors.textSubtle)
    expect(field.props.cursorColor).toBe(theme.colors.brand)
  })

  it('shows the label above the field and gives it to TalkBack as the field name', async () => {
    await render(
      <TextField
        label='Merchant'
        value=''
      />
    )

    expect(screen.getByText('Merchant')).toBeTruthy()
    expect(input().props.accessibilityLabel).toBe('Merchant')
  })

  describe('typing', () => {
    it('reports each change and shows what is typed', async () => {
      const onChangeText = jest.fn()
      await render(
        <TextField
          label='Merchant'
          value=''
          onChangeText={onChangeText}
        />
      )

      await fireEvent.changeText(input(), 'Blue Tokai')

      expect(onChangeText).toHaveBeenCalledWith('Blue Tokai')
    })

    it('keeps the typed value in a controlled field', async () => {
      await render(<Controlled label='Note' />)

      await fireEvent.changeText(input(), 'Split with Anjali')

      expect(screen.getByDisplayValue('Split with Anjali')).toBeTruthy()
    })

    it('passes input props through', async () => {
      await render(
        <TextField
          value=''
          secureTextEntry
          keyboardType='number-pad'
        />
      )

      expect(input().props).toMatchObject({ secureTextEntry: true, keyboardType: 'number-pad' })
    })
  })

  describe('focus', () => {
    it('turns the edge brand and 2 px while focused, keeping the text in place', async () => {
      const onFocus = jest.fn()
      const onBlur = jest.fn()
      await render(
        <TextField
          value=''
          onFocus={onFocus}
          onBlur={onBlur}
        />
      )

      await fireEvent(input(), 'focus')
      expect(frameStyle()).toMatchObject({ borderColor: theme.colors.brand, borderWidth: 2, paddingHorizontal: 13 })
      expect(onFocus).toHaveBeenCalledTimes(1)

      await fireEvent(input(), 'blur')
      expect(frameStyle()).toMatchObject({
        borderColor: theme.colors.lineStrong,
        borderWidth: 1,
        paddingHorizontal: 14,
      })
      expect(onBlur).toHaveBeenCalledTimes(1)
    })

    it('draws the focused edge without focus for stories', async () => {
      await render(
        <TextField
          value=''
          testOnly_focused
        />
      )

      expect(frameStyle()).toMatchObject({ borderColor: theme.colors.brand, borderWidth: 2 })
    })
  })

  describe('error', () => {
    it('turns the edge danger and shows the message below in dangerText', async () => {
      await render(
        <TextField
          label='Password'
          value='hunter22'
          error='That password is not correct.'
        />
      )

      expect(frameStyle()).toMatchObject({ borderColor: theme.colors.danger, borderWidth: 2 })
      const message = screen.getByText('That password is not correct.')
      expect(StyleSheet.flatten(message.props.style).color).toBe(theme.colors.dangerText)
    })

    it('stays danger while focused', async () => {
      await render(
        <TextField
          value=''
          error='Required'
        />
      )

      await fireEvent(input(), 'focus')

      expect(frameStyle().borderColor).toBe(theme.colors.danger)
    })

    it('shows the error in place of the hint, and gives it to TalkBack', async () => {
      await render(
        <TextField
          value=''
          hint='Often your customer ID'
          error='That password is not correct.'
        />
      )

      expect(screen.queryByText('Often your customer ID')).toBeNull()
      expect(input().props.accessibilityHint).toBe('That password is not correct.')
    })

    it('goes back to the resting edge when the error is cleared', async () => {
      const { rerender } = await render(
        <TextField
          value=''
          error='Required'
        />
      )

      await rerender(<TextField value='Blue Tokai' />)

      expect(frameStyle()).toMatchObject({ borderColor: theme.colors.lineStrong, borderWidth: 1 })
      expect(screen.queryByText('Required')).toBeNull()
    })
  })

  it('types into a plain TextInput outside a BottomSheet (the sheet’s own input inside one)', async () => {
    await render(<TextField label='Merchant' />)

    expect(sheetInputs()).toHaveLength(0)
    expect(input()).toBeTruthy()
  })

  it('lets a form move the focus to it', async () => {
    const ref = createRef<TextFieldHandle>()
    await render(
      <TextField
        ref={ref}
        label='Bank'
      />
    )
    // React Native's Jest mock gives TextInput a focus method
    const focus = jest.spyOn(TextInput.prototype as unknown as { focus: () => void }, 'focus')
    ref.current?.focus()
    expect(focus).toHaveBeenCalled()
  })

  it('shows a hint below the field in textSubtle', async () => {
    await render(
      <TextField
        value=''
        hint='Often your customer ID'
      />
    )

    const hint = screen.getByText('Often your customer ID')
    expect(StyleSheet.flatten(hint.props.style).color).toBe(theme.colors.textSubtle)
    expect(input().props.accessibilityHint).toBe('Often your customer ID')
  })

  it('draws a leading icon in iconSubtle', async () => {
    await render(
      <TextField
        value=''
        leadingIcon={LockKeyhole}
      />
    )

    expect(getIcon(LockKeyhole).props.stroke).toBe(theme.colors.iconSubtle)
  })

  it('draws what it is given at its end, after the input', async () => {
    await render(
      <TextField
        value='Pet'
        trailing={<View testID='clear' />}
      />
    )

    const frame = input().parent!
    expect(frame.children.at(-1)).toBe(screen.getByTestId('clear'))
  })

  it('cannot be edited when disabled, and draws the disabled colours', async () => {
    await render(
      <TextField
        value='Blue Tokai'
        disabled
        error='Ignored while disabled'
      />
    )

    expect(input().props.editable).toBe(false)
    expect(input().props.accessibilityState).toEqual({ disabled: true })
    expect(frameStyle()).toMatchObject({
      backgroundColor: theme.colors.actionDisabledBg,
      borderColor: theme.colors.lineDefault,
      borderWidth: 1,
    })
    expect(StyleSheet.flatten(input().props.style).color).toBe(theme.colors.actionDisabledFg)
    expect(screen.queryByText('Ignored while disabled')).toBeNull()
  })

  describe('stories', () => {
    it.each([
      ['Playground', Playground],
      ['States', States],
      ['Focused', Focused],
      ['ErrorMessage', ErrorMessage],
      ['Disabled', Disabled],
      ['LeadingIcon', LeadingIcon],
      ['Hint', Hint],
    ])('renders %s', async (_, Story) => {
      await render(<Story />)

      expect(screen.toJSON()).toBeTruthy()
    })

    it('can be typed into', async () => {
      await render(<Playground />)

      await fireEvent.changeText(input(), 'Blue Tokai')

      expect(screen.getByDisplayValue('Blue Tokai')).toBeTruthy()
    })
  })
})
