import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { CategoryAddedNote } from './category-added-note'
import * as stories from './category-added-note.stories'

const { Playground, Names } = composeStories(stories)

describe('CategoryAddedNote', () => {
  it('says the category was added and where to change its look', async () => {
    await render(<CategoryAddedNote name='Pets' />)

    expect(screen.getByText('Pets added. Change its icon or colour any time in Settings › Categories.')).toBeTruthy()
  })

  it.each([
    ['Playground', Playground],
    ['Names', Names],
  ])('renders the %s story', async (_name, Story) => {
    await render(<Story />)
    expect(screen.getAllByText(/added\. Change its icon/).length).toBeGreaterThan(0)
  })
})
