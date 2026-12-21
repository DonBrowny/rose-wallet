import { StoryScroll, StorySection } from '@/gallery/story-layout'
import type { Meta, StoryObj } from '@storybook/react-native'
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

const storyStyles = StyleSheet.create((theme) => ({
  // The board draws keys 96 wide.
  row: {
    flexDirection: 'row',
    gap: theme.spacing.xxs,
    width: 3 * 96 + 2 * theme.spacing.xxs,
  },
}))
