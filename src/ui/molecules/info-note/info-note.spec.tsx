import { getIcon } from '@/test-utils/host-queries'
import { light } from '@/theme/light'
import { paragraphLineHeight, typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { Info } from 'lucide-react-native'
import { StyleSheet } from 'react-native'
import { InfoNote } from './info-note'
import * as stories from './info-note.stories'
import { INFO_NOTE_ICON_SIZE } from './info-note.styles'

const { Playground, Variants, LinkStates } = composeStories(stories)

describe('InfoNote', () => {
  it('draws the text in meta, textMuted, as a paragraph', async () => {
    await render(<InfoNote text='Six months of history, held on this phone.' />)

    expect(
      StyleSheet.flatten(screen.getByText('Six months of history, held on this phone.').props.style)
    ).toMatchObject({
      fontSize: typography.meta.fontSize,
      lineHeight: Math.round(typography.meta.fontSize * paragraphLineHeight),
      color: light.colors.textMuted,
    })
  })

  it('draws a 15 dp icon in brandLink when given one', async () => {
    await render(
      <InfoNote
        icon={Info}
        text='Held on this phone.'
      />
    )

    const icon = getIcon(Info)
    expect(icon.props).toMatchObject({ width: INFO_NOTE_ICON_SIZE, height: INFO_NOTE_ICON_SIZE })
    expect(icon.props.stroke).toBe(light.colors.brandLink)
  })

  it('ends with a link in brandLink, and the whole card calls onLinkPress', async () => {
    const onLinkPress = jest.fn()
    await render(
      <InfoNote
        testID='note'
        text='Six months of history, held on this phone.'
        linkLabel='Export as CSV'
        onLinkPress={onLinkPress}
      />
    )

    expect(StyleSheet.flatten(screen.getByTestId('note-link-label').props.style)).toMatchObject({
      color: light.colors.brandLink,
      fontFamily: light.fonts.body[500],
    })
    const link = screen.getByRole('link', { name: 'Six months of history, held on this phone. Export as CSV' })
    expect(link).toBe(screen.getByTestId('note-link'))

    await fireEvent.press(link)

    expect(onLinkPress).toHaveBeenCalledTimes(1)
  })

  it('draws the pressed card in statePressedBg', async () => {
    await render(
      <InfoNote
        testID='note'
        text='Held on this phone.'
        linkLabel='Export as CSV'
        onLinkPress={jest.fn()}
        showPressed
      />
    )

    expect(StyleSheet.flatten(screen.getByTestId('note').props.style).backgroundColor).toBe(light.colors.statePressedBg)
  })

  it('draws a disabled link in textSubtle, and does nothing on a press', async () => {
    const onLinkPress = jest.fn()
    await render(
      <InfoNote
        testID='note'
        text='Held on this phone.'
        linkLabel='Exporting…'
        onLinkPress={onLinkPress}
        linkDisabled
        showPressed
      />
    )

    const link = screen.getByTestId('note-link')
    expect(link.props.accessibilityState).toMatchObject({ disabled: true })
    expect(StyleSheet.flatten(screen.getByTestId('note-link-label').props.style).color).toBe(light.colors.textSubtle)
    expect(StyleSheet.flatten(screen.getByTestId('note').props.style).backgroundColor).toBe(light.colors.surface1)

    await fireEvent.press(link)

    expect(onLinkPress).not.toHaveBeenCalled()
  })

  it('has no link without onLinkPress', async () => {
    await render(
      <InfoNote
        testID='note'
        text='Held on this phone.'
        linkLabel='Export as CSV'
      />
    )

    expect(screen.queryByTestId('note-link')).toBeNull()
    expect(screen.queryByText(/Export as CSV/)).toBeNull()
  })

  it.each([
    ['default', light.colors.surface1],
    ['inset', light.colors.surfaceInset],
  ] as const)('sits in a %s card', async (tone, backgroundColor) => {
    await render(
      <InfoNote
        testID='note'
        tone={tone}
        text='Held on this phone.'
      />
    )

    expect(StyleSheet.flatten(screen.getByTestId('note').props.style)).toMatchObject({
      backgroundColor,
      borderColor: light.colors.lineDefault,
      paddingVertical: 13,
      paddingHorizontal: 14,
    })
  })

  it.each([
    ['Playground', Playground],
    ['Variants', Variants],
    ['LinkStates', LinkStates],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
