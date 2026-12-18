import { palette } from '@/theme/legacy'
import { render } from '@testing-library/react-native'
import React from 'react'
import { StyleSheet } from 'react-native'
import { Input } from './input'

describe('Input', () => {
  it('renders the error message in the theme error color', async () => {
    const { getByText } = await render(<Input errorMessage='Wrong password' />)

    expect(StyleSheet.flatten(getByText('Wrong password').props.style).color).toBe(palette.utility.danger)
  })

  it('shows the helper text only when there is no error', async () => {
    const { getByText, queryByText, rerender } = await render(<Input helperText='Use your date of birth' />)
    expect(getByText('Use your date of birth')).toBeTruthy()

    await rerender(
      <Input
        helperText='Use your date of birth'
        errorMessage='Wrong password'
      />
    )
    expect(queryByText('Use your date of birth')).toBeNull()
  })
})
