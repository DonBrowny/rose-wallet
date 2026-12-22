import { getIcon } from '@/test-utils/host-queries'
import { light } from '@/theme/light'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { CircleAlert, History, RotateCw } from 'lucide-react-native'
import { StyleSheet } from 'react-native'
import { EmptyState } from './empty-state'
import * as stories from './empty-state.stories'
import { EMPTY_STATE_BUTTON_MIN_WIDTH, EMPTY_STATE_TEXT_MAX_WIDTH } from './empty-state.styles'

const { Playground, Empty, ErrorState, TextOnly, ButtonWidths, Tones } = composeStories(stories)

describe('EmptyState', () => {
  it('draws a 56 dp neutral tile, the title as a header in headingMd and the text in body, textMuted', async () => {
    await render(
      <EmptyState
        testID='state'
        icon={History}
        title='No imports yet'
        text='Statements you import show up here.'
      />
    )

    expect(
      StyleSheet.flatten(screen.getByTestId('state-tile', { includeHiddenElements: true }).props.style)
    ).toMatchObject({
      width: 56,
      backgroundColor: light.colors.surfaceInset,
    })
    const title = screen.getByRole('header', { name: 'No imports yet' })
    expect(StyleSheet.flatten(title.props.style)).toMatchObject({
      fontSize: typography.headingMd.fontSize,
      textAlign: 'center',
    })
    expect(StyleSheet.flatten(screen.getByText('Statements you import show up here.').props.style)).toMatchObject({
      fontSize: typography.body.fontSize,
      color: light.colors.textMuted,
      textAlign: 'center',
      maxWidth: EMPTY_STATE_TEXT_MAX_WIDTH,
    })
  })

  it.each([
    ['positive', 'positiveFill'],
    ['warning', 'warningFill'],
  ] as const)('draws the tile in its %s tone', async (tone, fill) => {
    await render(
      <EmptyState
        testID='state'
        icon={History}
        tone={tone}
        title='Done'
      />
    )

    expect(
      StyleSheet.flatten(screen.getByTestId('state-tile', { includeHiddenElements: true }).props.style).backgroundColor
    ).toBe(light.colors[fill])
  })

  it('gives the title, text and footnote the panel width, not the width of their words', async () => {
    await render(
      <EmptyState
        testID='state'
        icon={CircleAlert}
        title='Something went wrong'
        text='Your expenses are safe on this phone.'
        footnote='Error DB-READ-02'
      />
    )

    // A box sized to its text can be rounded a pixel short of it on Android, which wraps the last word
    // onto a line that is cut off (seen in dark at 360 dp).
    const style = (text: string) => StyleSheet.flatten(screen.getByText(text).props.style)
    expect(StyleSheet.flatten(screen.getByTestId('state-title').props.style)).toMatchObject({ alignSelf: 'stretch' })
    expect(style('Your expenses are safe on this phone.')).toMatchObject({
      width: '100%',
      maxWidth: EMPTY_STATE_TEXT_MAX_WIDTH,
    })
    expect(style('Error DB-READ-02')).toMatchObject({ alignSelf: 'stretch' })
  })

  it('caps the text at 300 dp', () => {
    expect(EMPTY_STATE_TEXT_MAX_WIDTH).toBe(300)
  })

  it('has one primary button, as wide as its label but at least 200, centred, that calls onAction', async () => {
    const onAction = jest.fn()
    await render(
      <EmptyState
        testID='state'
        icon={CircleAlert}
        title='Something went wrong'
        actionLabel='Try again'
        actionIcon={RotateCw}
        onAction={onAction}
      />
    )

    const button = screen.getByRole('button', { name: 'Try again' })
    const buttonStyle = StyleSheet.flatten(button.props.style)
    expect(EMPTY_STATE_BUTTON_MIN_WIDTH).toBe(200)
    expect(buttonStyle).toMatchObject({
      backgroundColor: light.colors.actionPrimaryBg,
      minWidth: EMPTY_STATE_BUTTON_MIN_WIDTH,
      alignSelf: 'center',
    })
    expect(buttonStyle.width).toBeUndefined()
    expect(buttonStyle.flex).toBeUndefined()
    expect(getIcon(RotateCw)).toBeTruthy()

    await fireEvent.press(button)

    expect(onAction).toHaveBeenCalledTimes(1)
  })

  it('has no button without onAction', async () => {
    await render(
      <EmptyState
        icon={History}
        title='No imports yet'
        actionLabel='Import a statement'
      />
    )

    expect(screen.queryByRole('button')).toBeNull()
  })

  it('draws a footnote under the button in mono, textSubtle', async () => {
    await render(
      <EmptyState
        icon={CircleAlert}
        title='Something went wrong'
        actionLabel='Try again'
        onAction={jest.fn()}
        footnote='Error DB-READ-02'
      />
    )

    expect(StyleSheet.flatten(screen.getByText('Error DB-READ-02').props.style)).toMatchObject({
      fontFamily: light.fonts.mono,
      color: light.colors.textSubtle,
    })
  })

  it.each([
    ['Playground', Playground],
    ['Empty', Empty],
    ['ErrorState', ErrorState],
    ['TextOnly', TextOnly],
    ['ButtonWidths', ButtonWidths],
    ['Tones', Tones],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.toJSON()).toBeTruthy()
  })
})
