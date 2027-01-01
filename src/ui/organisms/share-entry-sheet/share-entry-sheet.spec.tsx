import { composeStories } from '@storybook/react'
import { talkBackStops } from '@/test-utils/talkback'
import { configure, fireEvent, render, screen } from '@testing-library/react-native'
import * as stories from './share-entry-sheet.stories'

const { NotSetUp, NotOpened, NotOpenedOfSeveral, NotStarted } = composeStories(stories)

// The library's Jest mock draws a sheet where it stands and not in its host, so inside what an open sheet hides.
beforeAll(() => configure({ defaultIncludeHiddenElements: true }))

it('offers Rose when it is not set up, or to close', async () => {
  const onClose = jest.fn()
  const onOpenRose = jest.fn()
  await render(
    <NotSetUp
      onClose={onClose}
      onOpenRose={onOpenRose}
    />
  )

  await fireEvent.press(screen.getByRole('button', { name: 'Open Rose' }))
  expect(onOpenRose).toHaveBeenCalledTimes(1)
  expect(onClose).not.toHaveBeenCalled()
  await fireEvent.press(screen.getByRole('button', { name: 'Close' }))
  expect(onClose).toHaveBeenCalledTimes(1)
})

it('says what Rose takes when it could not open the image', async () => {
  await render(<NotOpened />)

  expect(screen.getByRole('header', { name: 'Couldn’t open the screenshot' })).toBeTruthy()
  expect(screen.getByText(/up to 20 MB/)).toBeTruthy()
})

it('gives the reason when Rose could not start', async () => {
  await render(<NotStarted />)

  expect(screen.getByText('App migration error: category-look: Error code 13: database or disk is full')).toBeTruthy()
})

it('says which of several images it could not open, before the title', async () => {
  await render(<NotOpenedOfSeveral />)

  const heard = talkBackStops(screen.container).map(({ name }) => name)
  expect(heard.slice(0, 2)).toEqual(['Screenshot 3 of 4', 'Couldn’t open the screenshot'])
})

it('says on the first of more than ten that only ten are read', async () => {
  await render(<NotOpened place={{ position: 1, count: 10, shared: 11 }} />)

  expect(screen.getByText('Only the first 10 of 11 are read.')).toBeTruthy()
})
