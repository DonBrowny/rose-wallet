import { StoryRow, StoryScroll, StorySection } from '@/gallery/story-layout'
import { Text } from '@/ui/atoms/text/text'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { Toggle, type ToggleProps } from './toggle'

// A toggle that switches when tapped, so every story can be tried.
function SwitchingToggle({ value: initialValue, ...props }: ToggleProps) {
  const [value, setValue] = useState(initialValue)

  return (
    <Toggle
      {...props}
      value={value}
      onValueChange={setValue}
    />
  )
}

const meta = {
  title: 'Atoms/Toggle',
  component: Toggle,
  args: {
    value: true,
    disabled: false,
    accessibilityLabel: 'Carry budget into future months',
    onValueChange: () => {},
  },
  render: (args) => (
    <SwitchingToggle
      key={JSON.stringify(args)}
      {...args}
    />
  ),
} satisfies Meta<typeof Toggle>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel, and tap the toggle. */
export const Playground: Story = {}

/** On and off side by side, as the board draws them. */
export const OnAndOff: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='on · off'>
        <StoryRow>
          <SwitchingToggle
            value
            onValueChange={() => {}}
            accessibilityLabel='On'
          />
          <SwitchingToggle
            value={false}
            onValueChange={() => {}}
            accessibilityLabel='Off'
          />
        </StoryRow>
      </StorySection>
    </StoryScroll>
  ),
}

export const Disabled: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='disabled on · disabled off'>
        <StoryRow>
          <Toggle
            value
            disabled
            onValueChange={() => {}}
            accessibilityLabel='Disabled on'
          />
          <Toggle
            value={false}
            disabled
            onValueChange={() => {}}
            accessibilityLabel='Disabled off'
          />
        </StoryRow>
      </StorySection>
    </StoryScroll>
  ),
}

/** In a row, as the budget sheet draws it (06-Home-budget-sheet). */
export const InARow: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='budget sheet'>
        <View style={storyStyles.row}>
          <Text
            variant='meta'
            tone='subtle'
            style={storyStyles.rowText}
          >
            Carry this budget into future months
          </Text>
          <SwitchingToggle
            value
            onValueChange={() => {}}
            accessibilityLabel='Carry budget into future months'
          />
        </View>
      </StorySection>
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create((theme) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: theme.colors.lineDefault,
  },
  rowText: {
    flex: 1,
  },
}))
