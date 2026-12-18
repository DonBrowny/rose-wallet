import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { BrandMark } from './brand-mark'
import * as stories from './brand-mark.stories'

const { Playground, InHomeBar } = composeStories(stories)

describe('BrandMark', () => {
  it('is an 8 dp square in brand, rounded 2, whatever the radius tokens are', async () => {
    await render(<BrandMark testID='mark' />)

    expect(StyleSheet.flatten(screen.getByTestId('mark', { includeHiddenElements: true }).props.style)).toMatchObject({
      width: 8,
      height: 8,
      borderRadius: 2,
      backgroundColor: light.colors.brand,
    })
  })

  it('is hidden from TalkBack', async () => {
    await render(<BrandMark testID='mark' />)

    expect(screen.getByTestId('mark', { includeHiddenElements: true }).props.importantForAccessibility).toBe(
      'no-hide-descendants'
    )
  })

  it('renders the stories', async () => {
    await render(<Playground />)
    await render(<InHomeBar />)

    expect(screen.getByText('August 2026')).toBeTruthy()
  })
})
