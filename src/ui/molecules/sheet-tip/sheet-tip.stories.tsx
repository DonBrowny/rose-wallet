import type { Meta, StoryObj } from '@storybook/react-native'
import { Lock } from 'lucide-react-native'
import { SheetTip } from './sheet-tip'

const meta = {
  title: 'Molecules/SheetTip',
  component: SheetTip,
  args: {
    icon: Lock,
    lead: 'Stays on this phone.',
    text: 'Rose sees only what you pick, and keeps it encrypted with the expense.',
  },
  parameters: { controls: { include: ['lead', 'text'] } },
} satisfies Meta<typeof SheetTip>

export default meta

type Story = StoryObj<typeof meta>

/** Change the words in the controls panel. */
export const Playground: Story = {}
