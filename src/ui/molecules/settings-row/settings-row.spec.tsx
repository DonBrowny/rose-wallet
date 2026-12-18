import { getIcon, queryIcon } from '@/test-utils/host-queries'
import { light } from '@/theme/light'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { ChevronRight, RotateCcw, Wallet } from 'lucide-react-native'
import { StyleSheet } from 'react-native'
import { SettingsRow } from './settings-row'
import * as stories from './settings-row.stories'
import { SETTINGS_ROW_MIN_HEIGHT } from './settings-row.styles'

const { Playground, InGroup, Framed, Badges, Danger, States } = composeStories(stories)

function rowStyle() {
  return StyleSheet.flatten(screen.getByTestId('row').props.style)
}

function iconStroke(testID: string) {
  return screen.getAllByTestId(testID, { includeHiddenElements: true })[0].props.stroke
}

describe('SettingsRow', () => {
  it('is a button that reads the title, the subtitle and the badge', async () => {
    const onPress = jest.fn()
    await render(
      <SettingsRow
        icon={Wallet}
        title='Message formats'
        subtitle='How each bank’s SMS is read'
        badge={{ label: '3 to review', tone: 'selected' }}
        onPress={onPress}
      />
    )

    await fireEvent.press(
      screen.getByRole('button', { name: 'Message formats, How each bank’s SMS is read, 3 to review' })
    )

    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('draws the icon in brandLink, the title in body medium, the subtitle in meta textSubtle, and a chevron', async () => {
    await render(
      <SettingsRow
        testID='row'
        icon={Wallet}
        title='Monthly budget'
        subtitle='₹60,000 · resets on the 1st'
      />
    )

    expect(iconStroke('row-icon')).toBe(light.colors.brandLink)
    expect(iconStroke('row-chevron')).toBe(light.colors.iconSubtle)
    expect(getIcon(ChevronRight)).toBeTruthy()
    expect(
      StyleSheet.flatten(screen.getByText('Monthly budget', { includeHiddenElements: true }).props.style)
    ).toMatchObject({
      fontSize: typography.body.fontSize,
      fontFamily: light.fonts.body[500],
      color: light.colors.textPrimary,
    })
    expect(
      StyleSheet.flatten(screen.getByText('₹60,000 · resets on the 1st', { includeHiddenElements: true }).props.style)
    ).toMatchObject({
      fontSize: typography.meta.fontSize,
      color: light.colors.textSubtle,
    })
  })

  it('has no edge of its own in a group card, at least 56 high', async () => {
    await render(
      <SettingsRow
        testID='row'
        icon={Wallet}
        title='Monthly budget'
      />
    )

    expect(rowStyle()).toMatchObject({ minHeight: SETTINGS_ROW_MIN_HEIGHT, borderWidth: 0 })
    expect(rowStyle().backgroundColor).toBeUndefined()
  })

  it('draws a lineSubtle hairline under it between rows', async () => {
    await render(
      <SettingsRow
        testID='row'
        icon={Wallet}
        title='Monthly budget'
        divider
      />
    )

    expect(rowStyle()).toMatchObject({ borderBottomWidth: 1, borderBottomColor: light.colors.lineSubtle })
  })

  it('draws its own surface1 card when framed', async () => {
    await render(
      <SettingsRow
        testID='row'
        icon={Wallet}
        title='Monthly budget'
        framed
      />
    )

    expect(rowStyle()).toMatchObject({
      backgroundColor: light.colors.surface1,
      borderWidth: 1,
      borderColor: light.colors.lineDefault,
      borderRadius: light.radius.md,
    })
  })

  it('draws the danger tone in dangerText and dangerIcon, without a chevron', async () => {
    await render(
      <SettingsRow
        testID='row'
        icon={RotateCcw}
        tone='danger'
        title='Reset app'
        subtitle='Delete every expense'
      />
    )

    expect(iconStroke('row-icon')).toBe(light.colors.dangerIcon)
    expect(StyleSheet.flatten(screen.getByText('Reset app', { includeHiddenElements: true }).props.style).color).toBe(
      light.colors.dangerText
    )
    expect(
      StyleSheet.flatten(screen.getByText('Delete every expense', { includeHiddenElements: true }).props.style).color
    ).toBe(light.colors.textSubtle)
    expect(queryIcon(ChevronRight)).toBeNull()
  })

  it('fills with statePressedBg when pressed', async () => {
    await render(
      <SettingsRow
        testID='row'
        icon={Wallet}
        title='Monthly budget'
        showPressed
      />
    )

    expect(rowStyle().backgroundColor).toBe(light.colors.statePressedBg)
  })

  it.each([
    ['Playground', Playground],
    ['InGroup', InGroup],
    ['Framed', Framed],
    ['Badges', Badges],
    ['Danger', Danger],
    ['States', States],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
