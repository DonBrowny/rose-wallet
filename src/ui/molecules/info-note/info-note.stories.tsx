import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { Info } from 'lucide-react-native'
import { InfoNote } from './info-note'

function noop() {}

const meta = {
  title: 'Molecules/InfoNote',
  component: InfoNote,
  args: {
    text: 'Six months of history, held on this phone.',
    icon: Info,
    linkLabel: 'Export as CSV',
    onLinkPress: noop,
    tone: 'default',
  },
  argTypes: {
    text: { control: 'text' },
    linkLabel: { control: 'text' },
    tone: { control: 'select', options: ['default', 'inset'] },
    icon: { control: false },
    onLinkPress: { control: false },
  },
} satisfies Meta<typeof InfoNote>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** With and without the icon and the link, in both tones. */
export const Variants: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Icon and link (History, 09)'>
        <InfoNote
          icon={Info}
          text='Six months of history, held on this phone.'
          linkLabel='Export as CSV'
          onLinkPress={noop}
        />
      </StorySection>
      <StorySection title='Icon only'>
        <InfoNote
          icon={Info}
          text='Rose reads only messages from banks. Personal messages are never opened.'
        />
      </StorySection>
      <StorySection title='Inset, no icon (Settings privacy, 12)'>
        <InfoNote
          tone='inset'
          text='Rose Wallet has no account, no server and no internet permission. Message text is stored encrypted, and nothing you see here can leave the phone.'
        />
      </StorySection>
    </StoryScroll>
  ),
}
