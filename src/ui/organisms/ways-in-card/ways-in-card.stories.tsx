import type { Meta, StoryObj } from '@storybook/react-native'
import { WaysInCard } from './ways-in-card'

const noop = () => {}

const meta = {
  title: 'Organisms/WaysInCard',
  component: WaysInCard,
  args: { onScanMessages: noop, onTypeExpense: noop, onImportStatement: noop },
} satisfies Meta<typeof WaysInCard>

export default meta

export const Playground: StoryObj<typeof meta> = {}
