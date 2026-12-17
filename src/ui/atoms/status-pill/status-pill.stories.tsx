import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { Surface } from '@/ui/atoms/surface/surface'
import type { Meta, StoryObj } from '@storybook/react-native'
import { StyleSheet } from 'react-native-unistyles'
import { StatusPill } from './status-pill'
import type { PillStatus } from './status-pill.styles'

const meta = {
  title: 'Atoms/StatusPill',
  component: StatusPill,
  args: {
    status: 'needsReview',
  },
  argTypes: {
    status: { control: 'select', options: ['needsReview', 'inUse', 'ignored'] },
  },
} satisfies Meta<typeof StatusPill>

export default meta

type Story = StoryObj<typeof meta>

const statuses: PillStatus[] = ['needsReview', 'inUse', 'ignored']

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** Every status on the screen, and on a card, where the screens draw them. */
export const Statuses: Story = {
  render: () => (
    <StoryScroll>
      {statuses.map((status) => (
        <StorySection
          key={status}
          title={status}
        >
          <StatusPill status={status} />
          <Surface style={storyStyles.card}>
            <StatusPill status={status} />
          </Surface>
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

export const NeedsReview: Story = { args: { status: 'needsReview' } }
export const InUse: Story = { args: { status: 'inUse' } }
export const Ignored: Story = { args: { status: 'ignored' } }

const storyStyles = StyleSheet.create((theme) => ({
  card: {
    padding: theme.spacing.md,
  },
}))
