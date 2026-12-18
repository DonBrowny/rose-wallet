import { dark } from '@/theme/dark'
import { extraDark } from '@/theme/extra-dark'
import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { AccessibilityInfo, StyleSheet } from 'react-native'
import { SkeletonBlock, SkeletonGroup } from './skeleton-block'
import * as stories from './skeleton-block.stories'
import type { SkeletonRadius } from './skeleton-block.styles'

const { Playground, Radii, HomeLoading } = composeStories(stories)

const { colors, radius } = light

function blockStyle() {
  return StyleSheet.flatten(screen.getByTestId('block', { includeHiddenElements: true }).props.style)
}

describe('SkeletonBlock', () => {
  it('is a block in the skeleton colour, full width with an sm corner by default', async () => {
    await render(
      <SkeletonBlock
        testID='block'
        height={11}
      />
    )

    expect(blockStyle()).toMatchObject({
      width: '100%',
      height: 11,
      borderRadius: radius.sm,
      backgroundColor: colors.skeleton,
    })
  })

  it.each<[SkeletonRadius, number]>([
    ['sm', radius.sm],
    ['md', radius.md],
    ['tile', radius.tile],
    ['chip', radius.chip],
  ])('takes the %s corner of the theme', async (name, value) => {
    await render(
      <SkeletonBlock
        testID='block'
        width={36}
        height={36}
        radius={name}
      />
    )

    expect(blockStyle()).toMatchObject({ width: 36, borderRadius: value })
  })

  it('has a skeleton colour in every theme, apart from the surfaces around it', () => {
    for (const theme of [light, dark, extraDark]) {
      expect(theme.colors.skeleton).toBeTruthy()
      expect(theme.colors.skeleton).not.toBe(theme.colors.bgScreen)
      expect(theme.colors.skeleton).not.toBe(theme.colors.surface1)
    }
  })

  it('is hidden from TalkBack', async () => {
    await render(
      <SkeletonBlock
        testID='block'
        height={11}
      />
    )

    expect(screen.queryByTestId('block')).toBeNull()
    expect(screen.getByTestId('block', { includeHiddenElements: true }).props).toMatchObject({
      accessible: false,
      importantForAccessibility: 'no-hide-descendants',
    })
  })
})

describe('SkeletonGroup', () => {
  it('is one busy element that TalkBack reads by its label', async () => {
    await render(
      <SkeletonGroup
        testID='group'
        accessibilityLabel='Loading your month'
      >
        <SkeletonBlock height={11} />
        <SkeletonBlock height={64} />
      </SkeletonGroup>
    )

    expect(screen.getByTestId('group').props).toMatchObject({
      accessible: true,
      accessibilityLabel: 'Loading your month',
      accessibilityState: { busy: true },
    })
  })

  it('announces the loading state once, however many blocks it holds and however often it renders', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {})
    const group = (
      <SkeletonGroup accessibilityLabel='Loading your imports'>
        <SkeletonBlock height={11} />
        <SkeletonBlock height={64} />
        <SkeletonBlock height={84} />
      </SkeletonGroup>
    )

    const { rerender } = await render(group)
    await rerender(group)

    // Only this group's label counts: an earlier test's group may announce late.
    expect(announce.mock.calls.filter(([text]) => text === 'Loading your imports')).toHaveLength(1)
    announce.mockRestore()
  })

  it('says "Loading" when given no label', async () => {
    await render(
      <SkeletonGroup testID='group'>
        <SkeletonBlock height={11} />
      </SkeletonGroup>
    )

    expect(screen.getByTestId('group').props.accessibilityLabel).toBe('Loading')
  })
})

describe('SkeletonBlock stories', () => {
  it('render', async () => {
    await render(<Playground testID='block' />)
    expect(blockStyle()).toMatchObject({ width: 150, height: 40 })

    await render(<Radii />)
    await render(<HomeLoading />)
    expect(screen.getByLabelText('Loading your month')).toBeTruthy()
  })
})
