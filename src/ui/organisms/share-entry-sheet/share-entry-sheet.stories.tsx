import type { Meta, StoryObj } from '@storybook/react-native'
import { ShareEntrySheet } from './share-entry-sheet'

const noop = () => {}

const meta = {
  title: 'Organisms/ShareEntrySheet',
  component: ShareEntrySheet,
  args: { visible: true, state: { kind: 'not-set-up' }, onClose: noop, onOpenRose: noop },
  parameters: { controls: { disable: true } },
} satisfies Meta<typeof ShareEntrySheet>

export default meta

type Story = StoryObj<typeof meta>

/** A share before onboarding is finished. */
export const NotSetUp: Story = {}

/** No image, one Rose can't open, or one that is too large. */
export const NotOpened: Story = { args: { state: { kind: 'not-opened' } } }

/** The database or a migration failed, with the reason in full. */
export const NotStarted: Story = {
  args: {
    state: {
      kind: 'not-started',
      reason: 'App migration error: category-look: Error code 13: database or disk is full',
    },
  },
}
