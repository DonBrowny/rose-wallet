import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { Text } from '@/ui/atoms/text/text'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { StyleSheet } from 'react-native-unistyles'
import { Slider, type SliderProps } from './slider'

function formatRupees(value: number): string {
  return `₹${value.toLocaleString('en-IN')}`
}

// A slider that moves and shows its value, so every story can be tried.
function BudgetSlider({ value: initialValue, ...props }: SliderProps) {
  const [value, setValue] = useState(initialValue)

  return (
    <>
      <Text
        variant='headingSm'
        tabular
      >
        {formatRupees(value)}
      </Text>
      <Slider
        {...props}
        value={value}
        onValueChange={setValue}
      />
    </>
  )
}

// The budget slider of 02-Onboarding-budget and 06-Home-budget-sheet.
const budget = {
  minimumValue: 10000,
  maximumValue: 200000,
  step: 2500,
  accessibilityLabel: 'Monthly budget',
  formatValue: formatRupees,
  onValueChange: () => {},
}

const meta = {
  title: 'Atoms/Slider',
  component: Slider,
  args: {
    ...budget,
    value: 60000,
    disabled: false,
  },
  render: (args) => (
    <BudgetSlider
      key={JSON.stringify(args)}
      {...args}
      style={storyStyles.slider}
    />
  ),
} satisfies Meta<typeof Slider>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel, and drag the thumb. */
export const Playground: Story = {}

/** Low, middle and high values. */
export const Values: Story = {
  render: () => (
    <StoryScroll>
      {[10000, 60000, 200000].map((value) => (
        <StorySection
          key={value}
          title={formatRupees(value)}
        >
          <BudgetSlider
            {...budget}
            value={value}
            style={storyStyles.slider}
          />
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

export const Disabled: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='disabled'>
        <BudgetSlider
          {...budget}
          value={60000}
          disabled
          style={storyStyles.slider}
        />
      </StorySection>
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create({
  // The board draws the slider 300 wide.
  slider: {
    maxWidth: 300,
  },
})
