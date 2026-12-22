import { light } from '@/theme/light'
import { composeStories } from '@storybook/react'
import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'
import { FileChip } from './file-chip'
import * as stories from './file-chip.stories'

const { Playground, Lengths } = composeStories(stories)

describe('FileChip', () => {
  it('reads as one item: the name and what the file is', async () => {
    await render(
      <FileChip
        testID='file'
        name='may.xlsx'
        detail='Excel · 38 rows'
      />
    )

    expect(screen.getByLabelText('may.xlsx, Excel · 38 rows')).toBeTruthy()
    expect(StyleSheet.flatten(screen.getByTestId('file').props.style)).toMatchObject({
      backgroundColor: light.colors.surface1,
      paddingVertical: 12,
      paddingHorizontal: 14,
    })
  })

  it('cuts a long name to one line', async () => {
    await render(
      <FileChip
        name='a-very-long-name.xlsx'
        detail='Excel'
      />
    )

    expect(screen.getByText('a-very-long-name.xlsx', { includeHiddenElements: true }).props.numberOfLines).toBe(1)
  })

  it.each([
    ['Playground', Playground],
    ['Lengths', Lengths],
  ])('renders the %s story', async (_, Story) => {
    await render(<Story />)
    expect(screen.toJSON()).toBeTruthy()
  })
})
