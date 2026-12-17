import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { Scrim } from './scrim'

const meta = {
  title: 'Atoms/Scrim',
  component: Scrim,
} satisfies Meta<typeof Scrim>

export default meta

type Story = StoryObj<typeof meta>

function Preview({ dismissable }: { dismissable: boolean }) {
  const [closes, setCloses] = useState(0)

  return (
    <View style={storyStyles.screen}>
      <View style={storyStyles.behind}>
        <Text
          variant='caption'
          tone='muted'
        >
          Screen behind
        </Text>
      </View>
      <Scrim onPress={dismissable ? () => setCloses((count) => count + 1) : undefined} />
      <Surface
        radius='lg'
        style={storyStyles.sheet}
      >
        <Text variant='caption'>{dismissable ? `Tap the scrim · ${closes} taps` : 'The scrim takes every tap'}</Text>
      </Surface>
    </View>
  )
}

/** Behind every bottom sheet and dialog. */
export const Default: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='static'>
        <Preview dismissable={false} />
      </StorySection>
      <StorySection title='closes on tap'>
        <Preview dismissable />
      </StorySection>
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create((theme) => ({
  screen: {
    height: 180,
    backgroundColor: theme.colors.bgScreen,
    borderRadius: theme.radius.md,
    overflow: 'hidden',
  },
  behind: {
    padding: theme.spacing.sm,
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: theme.spacing.md,
    backgroundColor: theme.colors.surface2,
  },
}))
