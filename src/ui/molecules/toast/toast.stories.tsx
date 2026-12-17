import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { Inbox } from 'lucide-react-native'
import { Toast } from './toast'
import type { ToastTone } from './toast.styles'

const tones: ToastTone[] = ['info', 'warning']

const sampleMessage: Record<ToastTone, string> = {
  info: '5 expenses imported from statement',
  warning: 'This takes you over today’s safe amount',
}

const meta = {
  title: 'Molecules/Toast',
  component: Toast,
  args: {
    message: sampleMessage.info,
    tone: 'info',
  },
  argTypes: {
    tone: { control: 'select', options: tones },
    icon: { control: false },
  },
} satisfies Meta<typeof Toast>

export default meta

type Story = StoryObj<typeof meta>

/** Change the message and tone in the controls panel. */
export const Playground: Story = {}

/** Info and warning, as the Molecules board draws them. */
export const Tones: Story = {
  render: () => (
    <StoryScroll>
      {tones.map((tone) => (
        <StorySection
          key={tone}
          title={tone}
        >
          <Toast
            tone={tone}
            message={sampleMessage[tone]}
          />
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

/** A message over two lines, and an icon of the caller's. */
export const Variants: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='long message'>
        <Toast message='12 expenses imported from HDFC-Aug-2026.xlsx. 3 were already in Rose and were skipped.' />
      </StorySection>
      <StorySection title='own icon'>
        <Toast
          icon={Inbox}
          message='3 messages read on this phone'
        />
      </StorySection>
    </StoryScroll>
  ),
}
