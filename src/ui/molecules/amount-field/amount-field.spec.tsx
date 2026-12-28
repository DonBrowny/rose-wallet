import { light } from '@/theme/light'
import { typography } from '@/theme/scales'
import { composeStories } from '@storybook/react'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { AmountField } from './amount-field'
import * as stories from './amount-field.stories'

const { Playground, Forms } = composeStories(stories)
const field = () => screen.getByLabelText('Amount in rupees')

it('draws an empty 0 in the placeholder colour of large amounts', async () => {
  await render(<Playground />)
  const zero = () => screen.queryByText('0', { includeHiddenElements: true })
  expect(zero()).toHaveStyle({ color: light.colors.amountPlaceholder, fontSize: typography.amountLg.fontSize })
  expect(field()).toHaveStyle({ fontSize: typography.amountLg.fontSize })
  await fireEvent.changeText(field(), '4')
  expect(zero()).toBeNull()
})

it('takes digits, one point and two decimals', async () => {
  const onChangeText = jest.fn()
  await render(
    <AmountField
      value=''
      onChangeText={onChangeText}
    />
  )
  for (const text of ['480', '1,245', '12.505', 'abc']) await fireEvent.changeText(field(), text)
  expect(onChangeText.mock.calls).toEqual([['480'], ['1245'], ['12.50'], ['']])
})

it('shows what is typed in the gallery', async () => {
  await render(<Playground />)
  await fireEvent.changeText(field(), '45.5')
  expect(field().props.value).toBe('45.5')
})

it('renders the Forms story', async () => {
  await render(<Forms />)
  expect(screen.getAllByLabelText('Amount in rupees')).toHaveLength(2)
})
