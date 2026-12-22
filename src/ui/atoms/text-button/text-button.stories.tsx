import { StoryRow, StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
import { CircleHelp, Pencil, Trash2 } from 'lucide-react-native'
import { useState } from 'react'
import { TextButton } from './text-button'
import type { TextButtonTone } from './text-button.styles'

const tones: TextButtonTone[] = ['brand', 'muted', 'destructive']

const meta = {
  title: 'Atoms/TextButton',
  component: TextButton,
  args: {
    label: 'Can’t select your file?',
    icon: CircleHelp,
    tone: 'brand',
    disabled: false,
    showPressed: false,
  },
  argTypes: {
    tone: { control: 'select', options: tones },
    // A component cannot be picked in the controls panel.
    icon: { control: false },
  },
} satisfies Meta<typeof TextButton>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. Tap to count presses. */
export const Playground: Story = {
  render: function PlaygroundStory(args) {
    const [presses, setPresses] = useState(0)

    return (
      <TextButton
        {...args}
        label={presses ? `${args.label} · ${presses}` : args.label}
        onPress={() => setPresses((count) => count + 1)}
      />
    )
  },
}

/** brand in brandLink, muted in textMuted, destructive in dangerOnBg. */
export const Tones: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='brand'>
        <TextButton
          icon={Pencil}
          label='Edit a copy'
        />
      </StorySection>
      <StorySection title='muted'>
        <TextButton
          tone='muted'
          label='Skip tour'
        />
      </StorySection>
      <StorySection title='destructive'>
        <TextButton
          tone='destructive'
          icon={Trash2}
          label='Delete this expense'
        />
      </StorySection>
    </StoryScroll>
  ),
}

/** Default, pressed and disabled side by side, in every tone. */
export const States: Story = {
  render: () => (
    <StoryScroll>
      {tones.map((tone) => (
        <StorySection
          key={tone}
          title={`${tone} · default, pressed, disabled`}
        >
          <StoryRow>
            <TextButton
              tone={tone}
              icon={Pencil}
              label='Default'
            />
            <TextButton
              tone={tone}
              icon={Pencil}
              label='Pressed'
              showPressed
            />
            <TextButton
              tone={tone}
              icon={Pencil}
              label='Disabled'
              disabled
            />
          </StoryRow>
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

/** With and without an icon. */
export const WithoutIcon: Story = {
  render: () => (
    <StoryScroll>
      <StoryRow>
        <TextButton label='See all' />
        <TextButton
          icon={CircleHelp}
          label='Can’t select your file?'
        />
      </StoryRow>
    </StoryScroll>
  ),
}
