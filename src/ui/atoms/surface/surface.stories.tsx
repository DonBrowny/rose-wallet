import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { Text } from '@/ui/atoms/text/text'
import type { Meta, StoryObj } from '@storybook/react-native'
import { StyleSheet } from 'react-native-unistyles'
import { Surface } from './surface'
import type { SurfaceTone } from './surface.styles'

const meta = {
  title: 'Atoms/Surface',
  component: Surface,
  args: {
    tone: 'default',
    dashed: false,
    radius: 'md',
  },
  argTypes: {
    tone: { control: 'select', options: ['default', 'inset', 'selected', 'warning', 'danger'] },
    radius: { control: 'select', options: ['md', 'lg'] },
  },
  render: (args) => (
    <Surface
      {...args}
      style={storyStyles.card}
    >
      <Text variant='title'>Blue Tokai Coffee</Text>
      <Text
        variant='caption'
        tone='muted'
      >
        Today · 9:12 AM
      </Text>
    </Surface>
  ),
} satisfies Meta<typeof Surface>

export default meta

type Story = StoryObj<typeof meta>

const tones: SurfaceTone[] = ['default', 'inset', 'selected', 'warning', 'danger']

/** Change the props in the controls panel. */
export const Playground: Story = {}

export const Tones: Story = {
  render: () => (
    <StoryScroll>
      {tones.map((tone) => (
        <StorySection
          key={tone}
          title={tone}
        >
          <Surface
            tone={tone}
            style={storyStyles.card}
          >
            <Text variant='title'>Blue Tokai Coffee</Text>
            <Text
              variant='caption'
              tone='muted'
            >
              Today · 9:12 AM
            </Text>
          </Surface>
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

/** A place to add or drop something. The dashed edge works in every tone. */
export const Dashed: Story = {
  render: () => (
    <StoryScroll>
      {(['default', 'inset'] as const).map((tone) => (
        <StorySection
          key={tone}
          title={`dashed, ${tone}`}
        >
          <Surface
            tone={tone}
            dashed
            style={storyStyles.dropZone}
          >
            <Text variant='title'>Drop a statement here</Text>
            <Text
              variant='caption'
              tone='muted'
            >
              Excel or CSV
            </Text>
          </Surface>
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

export const Radius: Story = {
  render: () => (
    <StoryScroll>
      {(['md', 'lg'] as const).map((radius) => (
        <StorySection
          key={radius}
          title={`radius ${radius}`}
        >
          <Surface
            radius={radius}
            style={storyStyles.tall}
          />
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create((theme) => ({
  card: {
    padding: 14,
    gap: theme.spacing.xxs,
  },
  dropZone: {
    alignItems: 'center',
    paddingVertical: 26,
    paddingHorizontal: 18,
    gap: theme.spacing.xxs,
  },
  tall: {
    height: 96,
  },
}))
