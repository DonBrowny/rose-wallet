import { getIcon } from '@/test-utils/host-queries'
import { PACE_ICON, paceColors } from '@/theme/expense-tokens'
import { light } from '@/theme/light'
import type { PaceState } from '@/theme/pace'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { PacePill } from './pace-pill'
import * as stories from './pace-pill.stories'
import { PACE_WEIGHT } from './pace-pill.styles'

const { Playground, States, Fresh, Under, On, Ahead, Over } = composeStories(stories)

const theme = light
const states: PaceState[] = ['fresh', 'under', 'on', 'ahead', 'over']

async function renderPill(state: PaceState) {
  await render(
    <PacePill
      testID='pill'
      state={state}
      label='Pace'
    />
  )
  return {
    pill: StyleSheet.flatten(screen.getByTestId('pill').props.style),
    label: StyleSheet.flatten(screen.getByText('Pace').props.style),
    icon: screen.getAllByTestId('pill-icon', { includeHiddenElements: true })[0],
  }
}

describe('PacePill', () => {
  it.each(states)('draws %s in the pace colours of the theme', async (state) => {
    const pace = paceColors(theme, state)
    const { pill, label, icon } = await renderPill(state)

    expect(pill).toMatchObject({
      borderColor: pace.border,
      backgroundColor: pace.fill,
      borderRadius: theme.radius.chip,
    })
    expect(label.color).toBe(pace.text)
    expect(icon.props.stroke).toBe(pace.icon)
  })

  it.each([
    ['under', light.colors.positiveFill],
    ['ahead', light.colors.warningFill],
    ['over', light.colors.dangerFill],
  ] as const)('fills %s with its status colour', async (state, fill) => {
    expect((await renderPill(state)).pill.backgroundColor).toBe(fill)
  })

  it('leaves on unfilled', async () => {
    expect((await renderPill('on')).pill.backgroundColor).toBeUndefined()
  })

  // User decision (2026-12-18): the fresh pill of 23-Home-empty, with a fill and brighter text.
  it('fills fresh with surface1 and writes it in textMuted at 500', async () => {
    const { pill, label, icon } = await renderPill('fresh')

    expect(pill.backgroundColor).toBe(light.colors.surface1)
    expect(pill.borderColor).toBe(light.colors.lineDefault)
    expect(label).toMatchObject({ color: light.colors.textMuted, fontFamily: light.fonts.body[500] })
    expect(icon.props.stroke).toBe(light.colors.textMuted)
  })

  it.each(states)('draws %s in the weight PaceColors gives it', (state) => {
    const { weight } = paceColors(theme, state)

    expect(PACE_WEIGHT[state]).toBe(weight === 500 ? 'medium' : 'regular')
  })

  it('draws the label in the meta token with tabular digits', async () => {
    const { label } = await renderPill('under')

    expect(label).toMatchObject({ fontSize: typography.meta.fontSize, fontVariant: ['tabular-nums'] })
  })

  it.each(states)('draws the icon the pace tokens give %s', async (state) => {
    await renderPill(state)

    expect(getIcon(PACE_ICON[state])).toBeTruthy()
  })

  it.each([
    ['Playground', Playground],
    ['States', States],
    ['Fresh', Fresh],
    ['Under', Under],
    ['On', On],
    ['Ahead', Ahead],
    ['Over', Over],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
