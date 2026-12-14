import { fireEvent, render } from '@testing-library/react-native'
import React from 'react'
import { StatementPasswordForm } from './statement-password-form'

describe('StatementPasswordForm', () => {
  it('submits the password typed', () => {
    const onSubmit = jest.fn()
    const { getByTestId, getByText } = render(
      <StatementPasswordForm
        fileName='statement.xlsx'
        wrongPassword={false}
        onSubmit={onSubmit}
        onCancel={jest.fn()}
      />
    )

    fireEvent.press(getByText('Open'))
    expect(onSubmit).not.toHaveBeenCalled()

    fireEvent.changeText(getByTestId('statement-password'), 'secret')
    fireEvent.press(getByText('Open'))
    expect(onSubmit).toHaveBeenCalledWith('secret')
  })

  it('says when the password was wrong', () => {
    const { getByText } = render(
      <StatementPasswordForm
        fileName='statement.xlsx'
        wrongPassword
        onSubmit={jest.fn()}
        onCancel={jest.fn()}
      />
    )

    expect(getByText('That password is not correct.')).toBeTruthy()
  })

  it('cancels', () => {
    const onCancel = jest.fn()
    const { getByText } = render(
      <StatementPasswordForm
        fileName='statement.xlsx'
        wrongPassword={false}
        onSubmit={jest.fn()}
        onCancel={onCancel}
      />
    )

    fireEvent.press(getByText('Cancel'))
    expect(onCancel).toHaveBeenCalled()
  })
})
