import type { Meta, StoryObj } from '@storybook/react-native'
import { AppError } from './error-boundary'

const meta: Meta<typeof AppError> = {
  title: 'Organisms/ErrorBoundary',
  component: AppError,
  args: { onRetry: () => {} },
}

export default meta

type Story = StoryObj<typeof meta>

/** In place of the whole app. The boundary itself is not drawn here: a story that throws would stop the gallery. */
export const Crashed: Story = {}
