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
    linkDisabled: { control: 'boolean' },
    showPressed: { control: 'boolean' },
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
          text='Rose Wallet has no account, no server and no internet permission. Message text, payment screenshots and receipts are stored encrypted, and Rose sends nothing off the phone unless you share it.'
        />
      </StorySection>
    </StoryScroll>
  ),
}

/** The link at rest, pressed (the whole card is the touch target), and disabled while its action runs. */
export const LinkStates: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Link'>
        <InfoNote
          icon={Info}
          text='Six months of history, held on this phone.'
          linkLabel='Export as CSV'
          onLinkPress={noop}
        />
      </StorySection>
      <StorySection title='Pressed'>
        <InfoNote
          icon={Info}
          text='Six months of history, held on this phone.'
          linkLabel='Export as CSV'
          onLinkPress={noop}
          showPressed
        />
      </StorySection>
      <StorySection title='Disabled, while exporting'>
        <InfoNote
          icon={Info}
          text='Six months of history, held on this phone.'
          linkLabel='Exporting…'
          onLinkPress={noop}
          linkDisabled
        />
      </StorySection>
    </StoryScroll>
  ),
}
