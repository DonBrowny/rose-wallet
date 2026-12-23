import { Text } from '@/ui/atoms/text/text'
import type { ComponentRef, Ref } from 'react'
import { Pressable, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native'
import { BUTTON_HIT_SLOP, styles, type CoachmarkSide } from './coachmark.styles'

export interface CoachmarkProps {
  /** The whole tip, to measure it. */
  ref?: Ref<ComponentRef<typeof View>>
  title: string
  text: string
  /** This tip's place in the tour, from 1. */
  step: number
  steps: number
  /** "Next", or "Got it" on the last. */
  nextLabel: string
  onNext: () => void
  onSkip: () => void
  /** Where the tip sits: the arrow points the other way. */
  side: CoachmarkSide
  /** From the tip's left edge to the arrow's. */
  arrowLeft: number
  /** Draws the buttons pressed, for the gallery. */
  showPressed?: boolean
  /** The title and the text: the place to move TalkBack's focus. */
  contentRef?: Ref<ComponentRef<typeof View>>
  /** The buttons get `${testID}-skip` and `${testID}-next`, the step `${testID}-step`. */
  testID?: string
  /** Layout only: position, maxHeight. */
  style?: StyleProp<ViewStyle>
}

/** A tip of the tour (63, 64): an inverted tooltip with an arrow, a title, a text, its step, Skip and Next. */
export function Coachmark({
  ref,
  title,
  text,
  step,
  steps,
  nextLabel,
  onNext,
  onSkip,
  side,
  arrowLeft,
  showPressed = false,
  contentRef,
  testID,
  style,
}: CoachmarkProps) {
  const child = (name: string) => (testID ? `${testID}-${name}` : undefined)

  return (
    <View
      ref={ref}
      testID={testID}
      style={[styles.tip(side), style]}
    >
      <View
        testID={child('arrow')}
        style={styles.arrow(side, arrowLeft)}
      />
      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        alwaysBounceVertical={false}
      >
        <View
          ref={contentRef}
          accessible
          accessibilityLabel={`Tip ${step} of ${steps}: ${title}. ${text}`}
        >
          <Text
            weight='semibold'
            style={styles.title}
          >
            {title}
          </Text>
          <Text
            variant='caption'
            paragraph
            style={styles.text}
          >
            {text}
          </Text>
        </View>
      </ScrollView>
      <View style={styles.foot}>
        <Text
          testID={child('step')}
          variant='meta'
          tabular
          // The tip's own label says it.
          importantForAccessibility='no'
          style={styles.step}
        >
          {`${step}/${steps}`}
        </Text>
        <Pressable
          testID={child('skip')}
          accessibilityRole='button'
          onPress={onSkip}
          hitSlop={BUTTON_HIT_SLOP}
          style={({ pressed }) => styles.skip(pressed || showPressed)}
        >
          <Text
            variant='caption'
            weight='medium'
            style={styles.skipLabel}
          >
            Skip
          </Text>
        </Pressable>
        <Pressable
          testID={child('next')}
          accessibilityRole='button'
          onPress={onNext}
          hitSlop={BUTTON_HIT_SLOP}
          style={({ pressed }) => styles.next(pressed || showPressed)}
        >
          <Text
            variant='caption'
            weight='semibold'
            style={styles.nextLabel}
          >
            {nextLabel}
          </Text>
        </Pressable>
      </View>
    </View>
  )
}
