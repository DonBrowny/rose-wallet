import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { Check, CircleAlert, FileUp, History, RotateCw, TriangleAlert } from 'lucide-react-native'
import { EmptyState } from './empty-state'

function noop() {}

const meta = {
  title: 'Molecules/EmptyState',
  component: EmptyState,
  args: {
    icon: History,
    title: 'No imports yet',
    text: 'Statements you import show up here, so you can undo one if something looks wrong.',
    actionLabel: 'Import a statement',
    actionIcon: FileUp,
    onAction: noop,
  },
  argTypes: {
    title: { control: 'text' },
    text: { control: 'text' },
    actionLabel: { control: 'text' },
    footnote: { control: 'text' },
    icon: { control: false },
    actionIcon: { control: false },
    onAction: { control: false },
  },
} satisfies Meta<typeof EmptyState>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** Nothing to show yet (Past imports, design-handoff/html/screens/54-Past-imports-empty.html). */
export const Empty: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Empty'>
        <EmptyState
          icon={History}
          title='No imports yet'
          text='Statements you import show up here, so you can undo one if something looks wrong.'
          actionLabel='Import a statement'
          actionIcon={FileUp}
          onAction={noop}
        />
      </StorySection>
    </StoryScroll>
  ),
}

/** An error with a retry and an error code under the button (Home, 28-Home-error.html). */
export const ErrorState: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Error'>
        <EmptyState
          icon={CircleAlert}
          title='Something went wrong'
          text='Rose couldn’t load your month. Your expenses are safe on this phone. Try again, and if it keeps happening, restart the app.'
          actionLabel='Try again'
          actionIcon={RotateCw}
          onAction={noop}
          footnote='Error DB-READ-02'
        />
      </StorySection>
    </StoryScroll>
  ),
}

/** Only a title and text, with no button. */
export const TextOnly: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='No action'>
        <EmptyState
          icon={History}
          title='Nothing here yet'
          text='Expenses you add show up here.'
        />
      </StorySection>
    </StoryScroll>
  ),
}

/** The button is as wide as its label, at least 200, and centred; the text is at most 300 wide. */
export const ButtonWidths: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Short label · 200 wide'>
        <EmptyState
          icon={CircleAlert}
          title='Something went wrong'
          text='Your expenses are safe on this phone.'
          actionLabel='Retry'
          onAction={noop}
        />
      </StorySection>
      <StorySection title='Long label · wider than 200'>
        <EmptyState
          icon={History}
          title='No imports yet'
          text='Statements you import show up here, so you can undo one if something looks wrong.'
          actionLabel='Import a bank or card statement'
          actionIcon={FileUp}
          onAction={noop}
        />
      </StorySection>
    </StoryScroll>
  ),
}

/** The tile's tones: positive for a success (38), warning for a failure (39). */
export const Tones: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Positive'>
        <EmptyState
          icon={Check}
          tone='positive'
          title='Statement imported'
          text='HDFC savings account mine · 1 – 14 Dec 2026'
        />
      </StorySection>
      <StorySection title='Warning'>
        <EmptyState
          icon={TriangleAlert}
          tone='warning'
          title='Couldn’t import this statement'
          text='Rose stopped before adding anything.'
        />
      </StorySection>
    </StoryScroll>
  ),
}
