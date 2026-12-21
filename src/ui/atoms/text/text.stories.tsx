import { StoryRow, StoryScroll, StorySection } from '@/gallery/story-layout'
import { typography, type TypeToken } from '@/theme/scales'
import { Surface } from '@/ui/atoms/surface/surface'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { Text } from './text'
import { isDisplay, type TextTone, type TextWeight } from './text.styles'

const meta = {
  title: 'Atoms/Text',
  component: Text,
  args: {
    children: 'What can you spend this month?',
    variant: 'body',
  },
  argTypes: {
    variant: { control: 'select', options: Object.keys(typography) },
    weight: { control: 'select', options: ['regular', 'medium', 'semibold'] },
    tone: {
      control: 'select',
      options: ['primary', 'secondary', 'muted', 'subtle', 'brand', 'positive', 'warning', 'danger'],
    },
  },
} satisfies Meta<typeof Text>

export default meta

type Story = StoryObj<typeof meta>

const tokens = Object.keys(typography) as TypeToken[]
const displayTokens = tokens.filter(isDisplay)
const weights: TextWeight[] = ['regular', 'medium', 'semibold']
const tones: TextTone[] = ['primary', 'secondary', 'muted', 'subtle', 'brand', 'positive', 'warning', 'danger']

// What each token is drawn with on the screens.
const samples: Record<TypeToken, string> = {
  amountXl: '₹38,420',
  amountLg: '₹21,580',
  headingXl: 'Nothing leaves this phone.',
  headingLg: 'Set a monthly budget',
  headingMd: 'What can you spend this month?',
  letter: 'P',
  letterSm: 'P',
  headingSm: 'Tap the merchant',
  titleLg: 'SUNRISE DAIRY',
  title: 'Review detected spends',
  body: 'Blue Tokai Coffee',
  caption: 'of ₹60,000 budget',
  meta: 'Today · 9:12 AM',
  label: 'Top categories',
  mono: 'HDFC Bank: Rs.480.00 debited from a/c XX4412',
  keypad: '1 2 3 · 0',
}

const paragraph =
  'Messages are read on this phone. Their text is stored encrypted and never leaves it. Nothing is sent anywhere, and you can delete it all from Settings.'

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** One line per token of the type scale, in its own weight. */
export const TypeScale: Story = {
  render: () => (
    <StoryScroll>
      {tokens.map((token) => (
        <StorySection
          key={token}
          title={token}
        >
          <Text variant={token}>{samples[token]}</Text>
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

/** Regular is the theme's body weight. Display fonts have no regular: it draws at 500. */
export const Weights: Story = {
  render: () => (
    <StoryScroll>
      {(['headingSm', 'title', 'body', 'caption'] as const).map((token) => (
        <StorySection
          key={token}
          title={token}
        >
          {weights.map((weight) => (
            <Text
              key={weight}
              variant={token}
              weight={weight}
            >
              {`${weight}: ${samples[token]}`}
            </Text>
          ))}
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

export const Tones: Story = {
  render: () => (
    <StoryScroll>
      {tones.map((tone) => (
        <StorySection
          key={tone}
          title={tone}
        >
          <Text tone={tone}>Messages are read on this phone.</Text>
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

/** Single-line line heights against paragraph line heights (1.55 times the font size). */
export const Paragraph: Story = {
  render: () => (
    <StoryScroll>
      {(['body', 'caption', 'meta'] as const).map((token) => (
        <View key={token}>
          <StorySection title={`${token}, single-line height`}>
            <Text
              variant={token}
              tone='muted'
            >
              {paragraph}
            </Text>
          </StorySection>
          <StorySection title={`${token}, paragraph`}>
            <Text
              variant={token}
              tone='muted'
              paragraph
            >
              {paragraph}
            </Text>
          </StorySection>
        </View>
      ))}
    </StoryScroll>
  ),
}

/**
 * The two amounts line up digit for digit when tabular. Fraunces (Light) has no tabular digits, so
 * its display amounts stay proportional (decided on #88).
 */
export const TabularDigits: Story = {
  render: () => (
    <StoryScroll>
      {(['amountLg', 'headingSm', 'body'] as const).map((token) => (
        <View key={token}>
          <StorySection title={`${token}, tabular`}>
            <Text
              variant={token}
              tabular
            >
              ₹111,111
            </Text>
            <Text
              variant={token}
              tabular
            >
              ₹999,000
            </Text>
          </StorySection>
          <StorySection title={`${token}, proportional`}>
            <Text
              variant={token}
              tabular={false}
            >
              ₹111,111
            </Text>
            <Text
              variant={token}
              tabular={false}
            >
              ₹999,000
            </Text>
          </StorySection>
        </View>
      ))}
    </StoryScroll>
  ),
}

/**
 * Android clips text at its line box. Each display token must show the whole comma, every descender
 * and the ring of Å: on the screen, inside a card that clips its corners, and in a row where a smaller
 * ₹ sits on the amount's baseline.
 */
export const DisplayClipping: Story = {
  render: () => (
    <StoryScroll>
      {displayTokens.map((token) => (
        <StorySection
          key={token}
          title={token}
        >
          <Text variant={token}>₹38,420</Text>
          <Text variant={token}>Ågjpqy,</Text>
          <Surface style={storyStyles.card}>
            <Text variant={token}>₹38,420 Ågjpqy,</Text>
          </Surface>
          <View style={storyStyles.baselineRow}>
            <Text
              variant='headingSm'
              tone='muted'
            >
              ₹
            </Text>
            <Text variant={token}>38,420</Text>
          </View>
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

function TapTarget({ label }: { label: string }) {
  const [taps, setTaps] = useState(0)

  return (
    <Pressable
      accessibilityRole='button'
      onPress={() => setTaps((count) => count + 1)}
    >
      <Surface
        tone='selected'
        style={storyStyles.tapTarget}
      >
        <Text
          variant='body'
          weight='medium'
        >{`${label} · ${taps} taps`}</Text>
      </Surface>
    </Pressable>
  )
}

/**
 * The room around display text must not take taps. The targets touch the text above and below them.
 * Tap the very bottom edge of a target above a text and the very top edge of one below: each count
 * must go up.
 */
export const TapThrough: Story = {
  render: () => (
    <StoryScroll>
      <View>
        <TapTarget label='Above the heading' />
        <Text variant='headingMd'>Ågjpqy, a heading</Text>
        <TapTarget label='Under the heading' />
        <Text variant='amountXl'>₹38,420</Text>
        <TapTarget label='Under the amount' />
      </View>
    </StoryScroll>
  ),
}

/** A Text inside a Text is a span: it takes its own variant, weight and tone. */
export const Nested: Story = {
  render: () => (
    <StoryScroll>
      <StoryRow>
        <Text tone='muted'>
          Spent <Text weight='semibold'>₹2,140</Text> at <Text tone='brand'>Blue Tokai Coffee</Text>
        </Text>
      </StoryRow>
      <Text variant='amountLg'>
        <Text
          variant='headingMd'
          tone='muted'
        >
          ₹
        </Text>
        38,420
      </Text>
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create((theme) => ({
  card: {
    padding: theme.spacing.sm,
  },
  baselineRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: theme.spacing.xxs,
  },
  tapTarget: {
    padding: theme.spacing.sm,
  },
}))
