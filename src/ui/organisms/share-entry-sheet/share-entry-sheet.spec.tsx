import { composeStories } from '@storybook/react'
import { configure, fireEvent, render, screen } from '@testing-library/react-native'
import * as stories from './share-entry-sheet.stories'

const { Reading, NotSetUp, NotOpened, NotStarted } = composeStories(stories)

// The library's Jest mock draws a sheet where it stands and not in its host, so inside what an open sheet hides.
beforeAll(() => configure({ defaultIncludeHiddenElements: true }))

it('says that it reads the screenshot on the phone, with only Cancel', async () => {
  const onClose = jest.fn()
  await render(<Reading onClose={onClose} />)

  expect(screen.getByRole('header', { name: 'Reading the screenshot' })).toBeTruthy()
  expect(screen.getByText('On this phone. Nothing is sent anywhere.')).toBeTruthy()
  expect(screen.getAllByRole('button')).toHaveLength(1)
  await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }))
  expect(onClose).toHaveBeenCalledTimes(1)
})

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
