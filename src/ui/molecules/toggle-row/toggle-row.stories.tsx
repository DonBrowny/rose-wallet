import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { Surface } from '@/ui/atoms/surface/surface'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { StyleSheet } from 'react-native-unistyles'
import { ToggleRow, type ToggleRowProps } from './toggle-row'

function noop() {}

const meta = {
  title: 'Molecules/ToggleRow',
  component: ToggleRow,
  args: {
    label: 'Also use for all expenses from SUNRISE DAIRY',
    description: '6 past expenses, and new ones as they arrive',
    value: false,
    disabled: false,
    framed: true,
    showPressed: false,
    onValueChange: noop,
  },
  argTypes: {
    label: { control: 'text' },
    description: { control: 'text' },
    value: { control: 'boolean' },
    disabled: { control: 'boolean' },
    framed: { control: 'boolean' },
    showPressed: { control: 'boolean' },
    onValueChange: { control: false },
  },
} satisfies Meta<typeof ToggleRow>

export default meta

type Story = StoryObj<typeof meta>

/** A row that switches when tapped. */
function LiveToggleRow(props: Omit<ToggleRowProps, 'value' | 'onValueChange'> & { initial: boolean }) {
  const { initial, ...rest } = props
  const [value, setValue] = useState(initial)

  return (
    <ToggleRow
      {...rest}
      value={value}
      onValueChange={setValue}
    />
  )
}

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** Off (the default on Recategorise, design-handoff/html/screens/60-Expense-recategorise.html) and on. Tap to switch. */
export const OnOff: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Off'>
        <LiveToggleRow
          initial={false}
          label='Also use for all expenses from SUNRISE DAIRY'
          description='6 past expenses, and new ones as they arrive'
        />
      </StorySection>
      <StorySection title='On'>
        <LiveToggleRow
          initial
          label='Also use for all expenses from SUNRISE DAIRY'
          description='6 past expenses, and new ones as they arrive'
        />
      </StorySection>
      <StorySection title='Label only'>
        <LiveToggleRow
          initial
          label='Carry this budget into future months'
        />
      </StorySection>
    </StoryScroll>
  ),
}

/** Pressed (statePressedBg) and disabled, off and on. */
export const States: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Pressed'>
        <ToggleRow
          label='Also use for all expenses from SUNRISE DAIRY'
          description='6 past expenses, and new ones as they arrive'
          value={false}
          onValueChange={noop}
          showPressed
        />
      </StorySection>
      <StorySection title='Disabled off'>
        <ToggleRow
          label='Also use for all expenses from SUNRISE DAIRY'
          description='6 past expenses, and new ones as they arrive'
          value={false}
          onValueChange={noop}
          disabled
        />
      </StorySection>
      <StorySection title='Disabled on'>
        <ToggleRow
          label='Also use for all expenses from SUNRISE DAIRY'
          description='6 past expenses, and new ones as they arrive'
          value
          onValueChange={noop}
          disabled
        />
      </StorySection>
    </StoryScroll>
  ),
}

/** Without a card of its own, inside a card or a sheet. */
export const Plain: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='In a card'>
        <Surface style={storyStyles.card}>
          <LiveToggleRow
            initial
            framed={false}
            label='Carry this budget into future months'
          />
        </Surface>
      </StorySection>
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create((theme) => ({
  card: {
    paddingHorizontal: 14,
    paddingVertical: theme.spacing.xs,
  },
}))
