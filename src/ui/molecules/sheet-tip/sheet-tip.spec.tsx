import { talkBackStops } from '@/test-utils/talkback'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import * as stories from './sheet-tip.stories'

const { Playground } = composeStories(stories)

it('is one line of text, and no button', async () => {
  await render(<Playground />)
  expect(talkBackStops(screen.container)).toEqual([
    expect.objectContaining({
      name: 'Stays on this phone. Rose sees only what you pick, and keeps it encrypted with the expense.',
      role: undefined,
      isPressable: false,
    }),
  ])
})
