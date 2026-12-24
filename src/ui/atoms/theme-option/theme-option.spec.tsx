import { light } from '@/theme/light'
import { themeNames, themes } from '@/theme/themes'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { ThemeOption } from './theme-option'
import * as stories from './theme-option.stories'

const { Playground, States } = composeStories(stories)

const styleOf = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID).props.style)

describe('ThemeOption', () => {
  it.each(themeNames)('draws the swatch of %s in its own screen, card and brand colours', async (theme) => {
    await render(
      <ThemeOption
        testID='option'
        theme={theme}
      />
    )

    const { colors, name } = themes[theme]
    expect(screen.getByText(name)).toBeTruthy()
    expect(styleOf(`option-${theme}`).backgroundColor).toBe(colors.bgScreen)
    expect(styleOf(`option-${theme}-card`).backgroundColor).toBe(colors.surface1)
    expect(styleOf(`option-${theme}-accent`).backgroundColor).toBe(colors.brand)
  })

  it('draws the swatch of System half in Light and half in Dark, as large as the others', async () => {
    await render(
      <ThemeOption
        testID='option'
        theme='system'
      />
    )

    expect(screen.getByText('System')).toBeTruthy()
    for (const theme of ['light', 'dark'] as const) {
      const { colors } = themes[theme]
      expect(styleOf(`option-${theme}`)).toMatchObject({ backgroundColor: colors.bgScreen, flex: 1 })
      expect(styleOf(`option-${theme}-card`).backgroundColor).toBe(colors.surface1)
      expect(styleOf(`option-${theme}-accent`).backgroundColor).toBe(colors.brand)
    }
    const { width, height } = styleOf('option-swatch')
    await screen.rerender(
      <ThemeOption
        testID='option'
        theme='light'
      />
    )
    expect(styleOf('option-swatch')).toMatchObject({ width, height })
  })

  it('says what System does to TalkBack', async () => {
    await render(<ThemeOption theme='system' />)

    expect(screen.getByRole('radio', { name: 'System, follows your phone' })).toBeTruthy()
  })

  it('marks the chosen one with a fill, an edge and a ring, and changes no size', async () => {
    await render(<States />)

    const resting = styleOf('resting-dark')
    const chosen = styleOf('chosen-dark')
    expect(resting).toMatchObject({ backgroundColor: light.colors.surface2, borderColor: light.colors.lineDefault })
    expect(resting.boxShadow).toBeUndefined()
    expect(chosen).toMatchObject({
      backgroundColor: light.colors.surfaceSelected,
      borderColor: light.colors.brandEdge,
      boxShadow: light.elevation.selected.boxShadow,
    })
    expect(chosen.borderWidth).toBe(resting.borderWidth)
    expect(styleOf('pressed-dark').backgroundColor).toBe(light.colors.statePressedBg)
  })

  it('is a radio that TalkBack reads by name, with its state', async () => {
    await render(<Playground theme='extraDark' />)

    const option = screen.getByRole('radio', { name: 'Extra dark' })
    expect(option.props.accessibilityState).toEqual({ checked: false })
    await fireEvent.press(option)
    expect(screen.getByRole('radio', { name: 'Extra dark' }).props.accessibilityState).toEqual({ checked: true })
  })
})
