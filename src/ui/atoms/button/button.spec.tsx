import { light } from '@/theme/light'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { Plus } from 'lucide-react-native'
import { StyleSheet } from 'react-native'
import { Button } from './button'
import * as stories from './button.stories'
import type { ButtonKind } from './button.styles'

const { Playground, Kinds, States, Sizes, WithIcon, IconOnly, FullWidth, OnScreens } = composeStories(stories)

// The Jest setup registers the themes; the first, light, is the active one.
const { colors, radius } = light

function buttonStyle(name: string) {
  return StyleSheet.flatten(screen.getByRole('button', { name }).props.style)
}

function labelStyle(text: string) {
  return StyleSheet.flatten(screen.getByText(text).props.style)
}

describe('Button', () => {
  it('is a button named by its label, and calls onPress', async () => {
    const onPress = jest.fn()
    await render(
      <Button
        label='Save expense'
        onPress={onPress}
      />
    )

    await fireEvent.press(screen.getByRole('button', { name: 'Save expense' }))

    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('does not call onPress when disabled, and says so to TalkBack', async () => {
    const onPress = jest.fn()
    await render(
      <Button
        label='Save expense'
        onPress={onPress}
        disabled
      />
    )

    const button = screen.getByRole('button', { name: 'Save expense' })
    await fireEvent.press(button)

    expect(onPress).not.toHaveBeenCalled()
    expect(button.props.accessibilityState).toMatchObject({ disabled: true })
  })

  it('draws a primary md button by default: 48 high, padding 16, radius.button, a 14 px medium label', async () => {
    await render(<Button label='Save expense' />)

    expect(buttonStyle('Save expense')).toMatchObject({
      height: 48,
      paddingHorizontal: 16,
      borderRadius: radius.button,
      borderWidth: 1,
      backgroundColor: colors.actionPrimaryBg,
      borderColor: colors.actionPrimaryBg,
      alignSelf: 'flex-start',
    })
    expect(labelStyle('Save expense')).toMatchObject({
      fontSize: typography.body.fontSize,
      fontFamily: light.fonts.body[500],
      color: colors.actionPrimaryFg,
    })
  })

  it.each([
    ['primary', colors.actionPrimaryBg, colors.actionPrimaryBg, colors.actionPrimaryFg],
    ['secondary', colors.actionSecondaryBg, colors.actionSecondaryBorder, colors.actionSecondaryFg],
    ['featured', colors.actionFeaturedBg, colors.actionFeaturedBg, colors.actionFeaturedFg],
    ['warning', colors.warningFill, colors.warningEdge, colors.warningText],
    ['danger', colors.actionSecondaryBg, colors.dangerEdge, colors.dangerText],
    ['destructive', colors.actionDangerBg, colors.actionDangerBg, colors.actionDangerFg],
  ] as const)(
    'fills the %s kind and colours its label from tokens',
    async (kind, backgroundColor, borderColor, color) => {
      await render(
        <Button
          kind={kind}
          label='Label'
        />
      )

      expect(buttonStyle('Label')).toMatchObject({ backgroundColor, borderColor })
      expect(labelStyle('Label').color).toBe(color)
    }
  )

  it('draws ghost with no fill and no edge, in brandLink', async () => {
    await render(
      <Button
        kind='ghost'
        label='See all 34'
      />
    )

    const style = buttonStyle('See all 34')
    expect(style.backgroundColor).toBeUndefined()
    expect(style.borderWidth).toBe(0)
    expect(labelStyle('See all 34').color).toBe(colors.brandLink)
  })

  it.each([
    ['primary', colors.actionPrimaryPressed, colors.actionPrimaryFg],
    ['secondary', colors.actionSecondaryPressed, colors.actionSecondaryFg],
    ['ghost', colors.surfaceSelected, colors.brandOnSelected],
    ['danger', colors.dangerFill, colors.dangerText],
  ] as const)('fills the pressed %s kind from its pressed token', async (kind, backgroundColor, color) => {
    await render(
      <Button
        kind={kind}
        label='Label'
        showPressed
      />
    )

    expect(buttonStyle('Label')).toMatchObject({ backgroundColor, opacity: 1 })
    expect(labelStyle('Label').color).toBe(color)
  })

  it('gives the pressed primary the pressed elevation', async () => {
    await render(
      <Button
        label='Label'
        showPressed
      />
    )

    expect(buttonStyle('Label').boxShadow).toBe(light.elevation.pressed.boxShadow)
  })

  it.each(['featured', 'warning', 'destructive'] as const)(
    'dims the pressed %s kind, which has no pressed token',
    async (kind) => {
      await render(
        <Button
          kind={kind}
          label='Label'
          showPressed
        />
      )

      expect(buttonStyle('Label').opacity).toBeLessThan(1)
    }
  )

  it.each(['primary', 'featured', 'warning', 'destructive'] as const)('fills the disabled %s kind', async (kind) => {
    await render(
      <Button
        kind={kind}
        label='Label'
        disabled
        showPressed
      />
    )

    expect(buttonStyle('Label')).toMatchObject({
      backgroundColor: colors.actionDisabledBg,
      borderColor: colors.actionDisabledBg,
      opacity: 1,
    })
    expect(labelStyle('Label').color).toBe(colors.actionDisabledFg)
  })

  it.each(['secondary', 'danger'] as const)('keeps only a lineDefault edge on the disabled %s kind', async (kind) => {
    await render(
      <Button
        kind={kind}
        label='Label'
        disabled
      />
    )

    expect(buttonStyle('Label')).toMatchObject({ borderColor: colors.lineDefault })
    expect(buttonStyle('Label').backgroundColor).toBeUndefined()
    expect(labelStyle('Label').color).toBe(colors.actionDisabledFg)
  })

  it('draws sm 40 high with a 13 px label, and still takes a 44 dp touch', async () => {
    await render(
      <Button
        size='sm'
        label='Undo import'
      />
    )

    const button = screen.getByRole('button', { name: 'Undo import' })
    const style = StyleSheet.flatten(button.props.style)
    expect(style.height).toBe(40)
    expect(style.height + button.props.hitSlop.top + button.props.hitSlop.bottom).toBeGreaterThanOrEqual(44)
    expect(labelStyle('Undo import').fontSize).toBe(typography.caption.fontSize)
  })

  it('needs no extra touch room at md', async () => {
    await render(<Button label='Save expense' />)

    expect(screen.getByRole('button', { name: 'Save expense' }).props.hitSlop).toBeUndefined()
  })

  it.each([
    ['primary', false, colors.actionPrimaryFg],
    ['warning', false, colors.warningText],
    ['secondary', true, colors.actionDisabledFg],
  ] as const)(
    'draws a leading icon in the label colour (%s, disabled: %s)',
    async (kind: ButtonKind, disabled, stroke) => {
      await render(
        <Button
          testID='button'
          kind={kind}
          icon={Plus}
          label='New template'
          disabled={disabled}
        />
      )

      const icon = screen.getAllByTestId('button-icon', { includeHiddenElements: true })[0]
      expect(icon.props.stroke).toBe(stroke)
      expect(icon.props.width).toBe(16)
      expect(screen.getByRole('button', { name: 'New template' })).toBeTruthy()
    }
  )

  it('stretches when fullWidth, and takes a layout style', async () => {
    await render(
      <Button
        label='New template'
        fullWidth
        style={{ marginTop: 12 }}
      />
    )

    expect(buttonStyle('New template')).toMatchObject({ alignSelf: 'stretch', marginTop: 12 })
  })

  it('draws only the icon when iconOnly, padded 18, and gives TalkBack the label', async () => {
    await render(
      <Button
        label='Back'
        kind='secondary'
        icon={Plus}
        iconOnly
        testID='back'
      />
    )

    expect(screen.queryByText('Back')).toBeNull()
    expect(screen.getByTestId('back-icon', { includeHiddenElements: true })).toBeTruthy()
    expect(buttonStyle('Back').paddingHorizontal).toBe(18)
  })

  it('takes a label for TalkBack in place of the visible one', async () => {
    await render(
      <Button
        label='Delete'
        accessibilityLabel='Delete the HDFC template'
      />
    )

    expect(screen.getByRole('button', { name: 'Delete the HDFC template' })).toBeTruthy()
  })

  it('counts presses in the Playground story', async () => {
    await render(<Playground />)

    await fireEvent.press(screen.getByRole('button'))

    expect(screen.getByText('Save expense · 1')).toBeTruthy()
  })

  it.each([
    ['Kinds', Kinds],
    ['States', States],
    ['Sizes', Sizes],
    ['WithIcon', WithIcon],
    ['IconOnly', IconOnly],
    ['FullWidth', FullWidth],
    ['OnScreens', OnScreens],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.getAllByRole('button').length).toBeGreaterThan(0)
  })
})
