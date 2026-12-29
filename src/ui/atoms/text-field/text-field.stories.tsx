import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { useIsKeyboardShown } from '@/hooks/use-is-keyboard-shown'
import { TextButton } from '@/ui/atoms/text-button/text-button'
import { Text } from '@/ui/atoms/text/text'
import type { Meta, StoryObj } from '@storybook/react-native'
import { LockKeyhole, Search, Store } from 'lucide-react-native'
import { memo, useLayoutEffect, useState } from 'react'
import { View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated'
import { StyleSheet } from 'react-native-unistyles'
import { createStore, useStore } from 'zustand'
import { TextField, type TextFieldProps } from './text-field'

// A field that keeps what is typed, so every story can be typed into.
function TypedField({ value: initialValue = '', ...props }: TextFieldProps) {
  const [value, setValue] = useState(initialValue)

  return (
    <TextField
      {...props}
      value={value}
      onChangeText={setValue}
    />
  )
}

const meta = {
  title: 'Atoms/TextField',
  component: TextField,
  args: {
    label: 'Merchant',
    placeholder: 'e.g. Blue Tokai',
    value: '',
    hint: '',
    error: '',
    disabled: false,
    testOnly_focused: false,
  },
  render: (args) => (
    <TypedField
      // Typing starts again from the new value when a control changes.
      key={JSON.stringify(args)}
      {...args}
      style={storyStyles.field}
    />
  ),
} satisfies Meta<typeof TextField>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel, and type into the field. */
export const Playground: Story = {}

/** Every state side by side, as the board and the import screens draw them. */
export const States: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='empty'>
        <TypedField
          label='Merchant'
          placeholder='e.g. Blue Tokai'
          style={storyStyles.field}
        />
      </StorySection>
      <StorySection title='filled'>
        <TypedField
          label='Note'
          placeholder='Optional'
          value='Split with Anjali'
          style={storyStyles.field}
        />
      </StorySection>
      <StorySection title='focused'>
        <TypedField
          label='Password'
          leadingIcon={LockKeyhole}
          value='hunter'
          secureTextEntry
          hint='Often your customer ID or date of birth, as the bank set it.'
          testOnly_focused
          style={storyStyles.field}
        />
      </StorySection>
      <StorySection title='error'>
        <TypedField
          label='Password'
          leadingIcon={LockKeyhole}
          value='hunter22'
          secureTextEntry
          error='That password is not correct.'
          style={storyStyles.field}
        />
      </StorySection>
      <StorySection title='disabled'>
        <TypedField
          label='Merchant'
          value='Blue Tokai Coffee'
          disabled
          style={storyStyles.field}
        />
      </StorySection>
    </StoryScroll>
  ),
}

/** The brand edge of a focused field (30-Import-password), next to a resting one. */
export const Focused: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='resting'>
        <TypedField
          label='Merchant'
          placeholder='e.g. Blue Tokai'
          style={storyStyles.field}
        />
      </StorySection>
      <StorySection title='focused'>
        <TypedField
          label='Merchant'
          placeholder='e.g. Blue Tokai'
          testOnly_focused
          style={storyStyles.field}
        />
      </StorySection>
    </StoryScroll>
  ),
}

/** A danger edge and the message below (31-Import-password-wrong). The error takes the hint's place. */
export const ErrorMessage: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='error'>
        <TypedField
          label='Password'
          leadingIcon={LockKeyhole}
          value='hunter22'
          secureTextEntry
          hint='Often your customer ID or date of birth, as the bank set it.'
          error='That password is not correct.'
          style={storyStyles.field}
        />
      </StorySection>
      <StorySection title='error, long message'>
        <TypedField
          label='Amount column'
          value='Withdrawal Amt.'
          error='This column has text in 3 rows. Pick the column that holds only amounts.'
          style={storyStyles.field}
        />
      </StorySection>
    </StoryScroll>
  ),
}

/** Cannot be edited. Shown empty and filled. */
export const Disabled: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='disabled, empty'>
        <TypedField
          label='Merchant'
          placeholder='e.g. Blue Tokai'
          disabled
          style={storyStyles.field}
        />
      </StorySection>
      <StorySection title='disabled, filled'>
        <TypedField
          label='Merchant'
          leadingIcon={Store}
          value='Blue Tokai Coffee'
          disabled
          style={storyStyles.field}
        />
      </StorySection>
    </StoryScroll>
  ),
}

/** An icon at the start of the field, in iconSubtle. */
export const LeadingIcon: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='password'>
        <TypedField
          label='Password'
          leadingIcon={LockKeyhole}
          placeholder='Password'
          secureTextEntry
          style={storyStyles.field}
        />
      </StorySection>
      <StorySection title='search, no label'>
        <TypedField
          accessibilityLabel='Search categories'
          leadingIcon={Search}
          placeholder='Search categories'
          style={storyStyles.field}
        />
      </StorySection>
    </StoryScroll>
  ),
}

/** A line of help below the field. */
export const Hint: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='hint'>
        <TypedField
          label='Password'
          leadingIcon={LockKeyhole}
          placeholder='Password'
          secureTextEntry
          hint='Often your customer ID or date of birth, as the bank set it.'
          style={storyStyles.field}
        />
      </StorySection>
    </StoryScroll>
  ),
}

/**
 * For .maestro/screens/keyboard-closes.yaml (#240): Remove takes the field away as the share sheet can: right after another
 * update, while something changes its size, and in a long JavaScript task. Reanimated then draws the screen without the
 * field before React Native's blur arrives. In the app that happens by chance. The keyboard has to close all the same.
 */
export const RemovedInALongTask: Story = { render: () => <RemovedField /> }

const LONG_TASK = 300
// What the app does about the removal comes in microtasks of the same task: these come after them.
const MICROTASKS = 50

function endTaskLate(left = MICROTASKS) {
  if (left > 0) return queueMicrotask(() => endTaskLate(left - 1))
  const end = Date.now() + LONG_TASK
  while (Date.now() < end);
}

// An update that Android takes a few frames to draw: Reanimated goes on when it has.
const LargeUpdate = memo(function LargeUpdate() {
  return (
    <View style={storyStyles.large}>
      {Array.from({ length: 600 }, (_, index) => (
        <View
          key={index}
          collapsable={false}
          style={storyStyles.part}
        />
      ))}
    </View>
  )
})

function RemovedField() {
  const [step, setStep] = useState<'shown' | 'leaving' | 'removed'>('shown')
  const [late] = useState(() => createStore(() => ({ step })))
  const lateStep = useStore(late, (state) => state.step)
  const isKeyboardShown = useIsKeyboardShown()
  // A width, not a transform: Reanimated then makes a new layout for each frame.
  const width = useSharedValue(40)
  const moving = useAnimatedStyle(() => ({ width: width.get() }))

  function remove() {
    width.set(withRepeat(withTiming(200, { duration: 200 }), 6, true))
    setTimeout(() => {
      setStep('leaving')
      setTimeout(() => setStep('removed'), 0)
    }, 200)
  }

  // A second update before the task ends, as the pinned buttons of a sheet make: it has the first one's effects run now.
  useLayoutEffect(() => {
    if (step !== 'removed') return
    late.setState({ step })
    endTaskLate()
  }, [step, late])

  return (
    <StoryScroll>
      <Animated.View style={[storyStyles.moving, moving]} />
      {step === 'shown' ? null : <LargeUpdate />}
      {step === 'removed' ? null : (
        <TypedField
          testID='removed-field'
          label='Merchant'
          style={storyStyles.field}
        />
      )}
      <TextButton
        testID='remove-field'
        label={lateStep === 'removed' ? 'Removed' : step === 'leaving' ? 'Removing' : 'Remove'}
        onPress={remove}
      />
      <Text testID='removed-field-keyboard'>{isKeyboardShown ? 'The keyboard is open' : 'The keyboard is closed'}</Text>
    </StoryScroll>
  )
}

const storyStyles = StyleSheet.create({
  moving: {
    height: 8,
  },
  large: {
    height: 8,
    overflow: 'hidden',
  },
  part: {
    height: 1,
  },
  field: {
    maxWidth: 372,
  },
})
