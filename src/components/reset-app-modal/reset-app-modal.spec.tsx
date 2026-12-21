import { fireEvent, render } from '@testing-library/react-native'
import React from 'react'
import { ResetAppModal } from './reset-app-modal'

const mockResetApp = jest.fn()
const mockReloadAppAsync = jest.fn()

jest.mock('@/services/reset-app-service', () => ({
  resetApp: () => mockResetApp(),
}))

jest.mock('expo', () => ({
  reloadAppAsync: (reason: string) => mockReloadAppAsync(reason),
}))

describe('ResetAppModal', () => {
  const mockOnCancel = jest.fn()

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('renders the modal when visible', async () => {
    const { getByText } = await render(
      <ResetAppModal
        isVisible={true}
        onCancel={mockOnCancel}
      />
    )

    expect(getByText('Reset App?')).toBeTruthy()
    expect(getByText(/This deletes all your data on this phone/)).toBeTruthy()
  })

  it('renders Cancel and Reset buttons', async () => {
    const { getByText } = await render(
      <ResetAppModal
        isVisible={true}
        onCancel={mockOnCancel}
      />
    )

    expect(getByText('Cancel')).toBeTruthy()
    expect(getByText('Reset')).toBeTruthy()
  })

  it('calls onCancel when Cancel button is pressed', async () => {
    const { getByText } = await render(
      <ResetAppModal
        isVisible={true}
        onCancel={mockOnCancel}
      />
    )

    await fireEvent.press(getByText('Cancel'))

    expect(mockOnCancel).toHaveBeenCalledTimes(1)
  })

  it('calls resetApp and reloadAppAsync when Reset button is pressed', async () => {
    const { getByText } = await render(
      <ResetAppModal
        isVisible={true}
        onCancel={mockOnCancel}
      />
    )

    await fireEvent.press(getByText('Reset'))

    expect(mockResetApp).toHaveBeenCalledTimes(1)
    expect(mockReloadAppAsync).toHaveBeenCalledWith('Reset app data')
  })

  it('disables Cancel button while resetting', async () => {
    const { getByText } = await render(
      <ResetAppModal
        isVisible={true}
        onCancel={mockOnCancel}
      />
    )

    await fireEvent.press(getByText('Reset'))

    // After pressing reset, cancel should be disabled
    const cancelButton = getByText('Cancel')
    await fireEvent.press(cancelButton)

    // onCancel should only have been called 0 times since button is disabled
    expect(mockOnCancel).not.toHaveBeenCalled()
  })

  it('shows warning text about data deletion', async () => {
    const { getByText } = await render(
      <ResetAppModal
        isVisible={true}
        onCancel={mockOnCancel}
      />
    )

    expect(getByText(/transactions, message formats, categories and settings/)).toBeTruthy()
    expect(getByText(/It can’t be undone/)).toBeTruthy()
  })
})
