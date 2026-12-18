import { render } from '@testing-library/react-native'
import React from 'react'
import { Loading } from './loading'

describe('Loading', () => {
  it('renders default title, description, image and lottie', async () => {
    const { getByText, getByTestId } = await render(<Loading />)
    expect(getByText('Loading...')).toBeTruthy()
    expect(getByText('Please wait while we process your request')).toBeTruthy()
    expect(getByTestId('loading-image')).toBeTruthy()
    expect(getByTestId('lottie-view')).toBeTruthy()
  })

  it('renders custom title and description', async () => {
    const { getByText } = await render(
      <Loading
        title='Syncing'
        description='Almost there'
      />
    )
    expect(getByText('Syncing')).toBeTruthy()
    expect(getByText('Almost there')).toBeTruthy()
  })

  it('hides image when showImage is false', async () => {
    const { queryByTestId } = await render(<Loading showImage={false} />)
    expect(queryByTestId('loading-image')).toBeNull()
  })
})
