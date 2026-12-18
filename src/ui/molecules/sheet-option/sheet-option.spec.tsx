import { light } from '@/theme/light'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { Pencil } from 'lucide-react-native'
import { StyleSheet } from 'react-native'
import { SheetOption } from './sheet-option'
import * as stories from './sheet-option.stories'

const { Playground, AddExpense, States } = composeStories(stories)

const { colors, radius } = light

describe('SheetOption', () => {
  it('is one button that TalkBack reads with its description', async () => {
    const onPress = jest.fn()
    await render(
      <SheetOption
        icon={Pencil}
        title='Type it in'
        description='Cash, splits, anything the bank misses'
        onPress={onPress}
      />
    )

    await fireEvent.press(screen.getByRole('button', { name: 'Type it in, Cash, splits, anything the bank misses' }))

    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('keeps the title on one line and lets the description wrap to a second on a narrow phone', async () => {
    await render(
      <SheetOption
        icon={Pencil}
        title='Type it in'
        description='Cash, splits, anything the bank misses'
      />
    )

    expect(screen.getByText('Type it in').props.numberOfLines).toBe(1)
    expect(screen.getByText('Cash, splits, anything the bank misses').props.numberOfLines).toBe(2)
  })

  it('draws a 56 dp card on surface1 with a lineStrong edge', async () => {
    await render(
      <SheetOption
        icon={Pencil}
        title='Type it in'
      />
    )

    expect(StyleSheet.flatten(screen.getByRole('button', { name: 'Type it in' }).props.style)).toMatchObject({
      minHeight: 56,
      padding: 14,
      gap: 13,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.lineStrong,
      backgroundColor: colors.surface1,
    })
  })

  it('fills with statePressedBg when pressed', async () => {
    await render(
      <SheetOption
        icon={Pencil}
        title='Type it in'
        showPressed
      />
    )

    expect(StyleSheet.flatten(screen.getByRole('button', { name: 'Type it in' }).props.style)).toMatchObject({
      backgroundColor: colors.statePressedBg,
    })
  })

  it('sets the title in the title token and the description in meta, textMuted', async () => {
    await render(
      <SheetOption
        icon={Pencil}
        title='Type it in'
        description='Cash'
      />
    )

    expect(StyleSheet.flatten(screen.getByText('Type it in').props.style)).toMatchObject({
      fontSize: typography.title.fontSize,
      color: colors.textPrimary,
    })
    expect(StyleSheet.flatten(screen.getByText('Cash').props.style)).toMatchObject({
      fontSize: typography.meta.fontSize,
      color: colors.textMuted,
    })
  })

  it('renders the stories', async () => {
    await render(<Playground />)
    await fireEvent.press(screen.getByRole('button'))
    expect(screen.getByText('Type it in · 1')).toBeTruthy()

    await render(<AddExpense />)
    expect(screen.getByText('Scan messages')).toBeTruthy()

    await render(<States />)
    expect(screen.getByText('Import a statement')).toBeTruthy()
  })
})
