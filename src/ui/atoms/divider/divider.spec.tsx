import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { Divider } from './divider'
import * as stories from './divider.stories'

const { Horizontal, Vertical } = composeStories(stories)

function rootStyle() {
  const root = screen.toJSON() as { props: { style: never } }
  return StyleSheet.flatten(root.props.style)
}

describe('Divider', () => {
  it('draws a 1 px lineSubtle rule across its parent', async () => {
    await render(<Divider />)

    expect(rootStyle()).toMatchObject({ height: 1, alignSelf: 'stretch', backgroundColor: light.colors.lineSubtle })
  })

  it('draws a vertical rule', async () => {
    await render(<Divider orientation='vertical' />)

    expect(rootStyle()).toMatchObject({ width: 1, alignSelf: 'stretch', backgroundColor: light.colors.lineSubtle })
  })

  it('is hidden from TalkBack', async () => {
    await render(<Divider />)

    expect((screen.toJSON() as { props: { importantForAccessibility: string } }).props.importantForAccessibility).toBe(
      'no'
    )
  })

  it.each([
    ['Horizontal', Horizontal],
    ['Vertical', Vertical],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)

    expect(screen.getByText(Story === Horizontal ? 'Swiggy' : 'Left')).toBeTruthy()
  })
})
