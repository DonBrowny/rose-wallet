import { render, screen } from '@testing-library/react-native'
import { ManualEntryScreen } from './manual-entry-screen'

it('says that typing an expense in is coming', async () => {
  await render(<ManualEntryScreen />)
  expect(screen.getByText('Coming soon')).toBeTruthy()
})
