import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { Text } from '@/ui/atoms/text/text'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { KeypadKey } from './keypad-key'

const meta = {
  title: 'Atoms/KeypadKey',
  component: KeypadKey,
  args: {
    kind: 'digit',
    label: '7',
    disabled: false,
    testOnly_pressed: false,
    onPress: () => {},
  },
  argTypes: {
    kind: { control: 'select', options: ['digit', 'delete'] },
  },
  render: (args) => (
    <View style={storyStyles.row}>
      <KeypadKey {...args} />
    </View>
  ),
} satisfies Meta<typeof KeypadKey>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** Default, pressed and delete side by side, as the Atoms board draws them. */
export const States: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='default · pressed · delete'>
        <View style={storyStyles.row}>
          <KeypadKey
            label='7'
            onPress={() => {}}
          />
          <KeypadKey
            label='8'
            testOnly_pressed
            onPress={() => {}}
          />
          <KeypadKey
            kind='delete'
            onPress={() => {}}
          />
        </View>
      </StorySection>
      <StorySection title='delete pressed'>
        <View style={storyStyles.row}>
          <KeypadKey
            kind='delete'
            testOnly_pressed
            onPress={() => {}}
          />
        </View>
      </StorySection>
    </StoryScroll>
  ),
}

export const Disabled: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='disabled digit · disabled delete'>
        <View style={storyStyles.row}>
          <KeypadKey
            label='7'
            disabled
            onPress={() => {}}
          />
          <KeypadKey
            kind='delete'
            disabled
            onPress={() => {}}
          />
        </View>
      </StorySection>
    </StoryScroll>
  ),
}

const rows = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
]

/** The whole keypad of 11-Manual-entry. Type an amount; a long press on delete clears it. */
export const Keypad: Story = {
  render: function KeypadStory() {
    const [amount, setAmount] = useState('')

    return (
      <StoryScroll>
        <StorySection title='amount'>
          <Text
            variant='headingSm'
            tabular
          >{`₹${amount || '0'}`}</Text>
        </StorySection>
        <View style={storyStyles.keypad}>
          {rows.map((row) => (
            <View
              key={row.join('')}
              style={storyStyles.keypadRow}
            >
              {row.map((digit) => (
                <KeypadKey
                  key={digit}
                  label={digit}
                  onPress={() => setAmount((current) => current + digit)}
                />
              ))}
            </View>
          ))}
          <View style={storyStyles.keypadRow}>
            <KeypadKey
              label='·'
              accessibilityLabel='Decimal point'
              onPress={() => setAmount((current) => (current.includes('.') ? current : `${current || '0'}.`))}
            />
            <KeypadKey
              label='0'
              onPress={() => setAmount((current) => current + '0')}
            />
            <KeypadKey
              kind='delete'
              onPress={() => setAmount((current) => current.slice(0, -1))}
              onLongPress={() => setAmount('')}
            />
          </View>
        </View>
      </StoryScroll>
    )
  },
}

const storyStyles = StyleSheet.create((theme) => ({
  // The board draws keys 96 wide.
  row: {
    flexDirection: 'row',
    gap: theme.spacing.xxs,
    width: 3 * 96 + 2 * theme.spacing.xxs,
  },
  keypad: {
    gap: theme.spacing.xxs,
  },
  keypadRow: {
    flexDirection: 'row',
    gap: theme.spacing.xxs,
  },
}))
