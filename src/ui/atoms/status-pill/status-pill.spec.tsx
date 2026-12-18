import { getIcon } from '@/test-utils/host-queries'
import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { STATUS_ICONS, StatusPill } from './status-pill'
import * as stories from './status-pill.stories'

const { Playground, Statuses, NeedsReview, InUse, Ignored } = composeStories(stories)

const theme = light

describe('StatusPill', () => {
  it.each([
    ['needsReview', 'Needs review', theme.colors.brandOnSelected, theme.colors.brandEdge, theme.colors.surfaceSelected],
    ['inUse', 'In use', theme.colors.brandLink, theme.colors.brandEdge, undefined],
    ['ignored', 'Ignored', theme.colors.textSubtle, theme.colors.lineDefault, undefined],
  ] as const)('draws %s as "%s" in its colours', async (status, label, content, borderColor, backgroundColor) => {
    await render(
      <StatusPill
        testID='pill'
        status={status}
      />
    )

    expect(StyleSheet.flatten(screen.getByTestId('pill').props.style)).toMatchObject({
      borderColor,
      backgroundColor,
      borderRadius: theme.radius.chip,
    })
    expect(StyleSheet.flatten(screen.getByText(label).props.style).color).toBe(content)
    expect(screen.getAllByTestId('pill-icon', { includeHiddenElements: true })[0].props.stroke).toBe(content)
    expect(getIcon(STATUS_ICONS[status])).toBeTruthy()
  })

  it('takes other wording', async () => {
    await render(
      <StatusPill
        status='needsReview'
        label='Review'
      />
    )

    expect(screen.getByText('Review')).toBeTruthy()
  })

  it.each([
    ['Playground', Playground],
    ['Statuses', Statuses],
    ['NeedsReview', NeedsReview],
    ['InUse', InUse],
    ['Ignored', Ignored],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
