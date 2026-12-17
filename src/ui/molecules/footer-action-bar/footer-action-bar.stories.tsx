import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { Text } from '@/ui/atoms/text/text'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { ScrollView, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { FooterActionBar } from './footer-action-bar'

const meta = {
  title: 'Molecules/FooterActionBar',
  component: FooterActionBar,
  args: {
    secondary: { label: 'Ignore format' },
    primary: { label: 'Next example' },
  },
} satisfies Meta<typeof FooterActionBar>

export default meta

type Story = StoryObj<typeof meta>

/** Change the labels in the controls panel. Tap a button to count presses. */
export const Playground: Story = {
  render: function PlaygroundStory(args) {
    const [presses, setPresses] = useState(0)

    return (
      <View style={storyStyles.frame}>
        <FooterActionBar
          secondary={args.secondary}
          primary={{
            ...args.primary,
            label: presses ? `${args.primary.label} · ${presses}` : args.primary.label,
            onPress: () => setPresses((count) => count + 1),
          }}
        />
      </View>
    )
  },
}

/** Two buttons, one button, and a line above the buttons. */
export const Forms: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='two buttons (board, 47)'>
        <View style={storyStyles.frame}>
          <FooterActionBar
            secondary={{ label: 'Back' }}
            primary={{ label: 'Save and import' }}
          />
        </View>
      </StorySection>
      <StorySection title='one button'>
        <View style={storyStyles.frame}>
          <FooterActionBar primary={{ label: 'Add 5 expenses' }} />
        </View>
      </StorySection>
      <StorySection title='with a line above'>
        <View style={storyStyles.frame}>
          <FooterActionBar
            secondary={{ label: 'Back' }}
            primary={{ label: 'Next', disabled: true }}
          >
            <Text
              variant='caption'
              tone='muted'
              align='center'
            >
              Pick the column with the amount to go on
            </Text>
          </FooterActionBar>
        </View>
      </StorySection>
    </StoryScroll>
  ),
}

/** Pinned to the foot of a screen while the content scrolls behind the hairline. */
export const Pinned: Story = {
  render: () => (
    <View style={storyStyles.screen}>
      <ScrollView contentContainerStyle={storyStyles.content}>
        {Array.from({ length: 16 }, (_, index) => (
          <Text
            key={index}
            variant='body'
          >
            {`Transaction ${index + 1}`}
          </Text>
        ))}
      </ScrollView>
      <FooterActionBar
        secondary={{ label: 'Back' }}
        primary={{ label: 'Save and import' }}
      />
    </View>
  ),
}

const storyStyles = StyleSheet.create((theme) => ({
  frame: {
    borderRadius: theme.radius.md,
    overflow: 'hidden',
  },
  screen: {
    flex: 1,
    backgroundColor: theme.colors.bgScreen,
  },
  content: {
    padding: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
}))
