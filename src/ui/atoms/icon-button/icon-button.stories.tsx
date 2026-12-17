import { StoryRow, StoryScroll, StorySection } from '@/gallery/story-layout'
import type { ColorToken } from '@/ui/atoms/icon/icon.styles'
import { Text } from '@/ui/atoms/text/text'
import type { Meta, StoryObj } from '@storybook/react-native'
import { ArrowLeft, History, LayoutGrid, List, Pencil, Settings, Trash2 } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { IconButton } from './icon-button'

const colors: ColorToken[] = ['textPrimary', 'textSubtle', 'iconSubtle', 'brandLink']

const meta = {
  title: 'Atoms/IconButton',
  component: IconButton,
  args: {
    icon: ArrowLeft,
    accessibilityLabel: 'Back',
    color: 'textPrimary',
    iconSize: 20,
    selected: false,
    disabled: false,
    showPressed: false,
  },
  argTypes: {
    // A component cannot be picked in the controls panel.
    icon: { control: false },
    color: { control: 'select', options: colors },
    iconSize: { control: { type: 'number', min: 14, max: 28, step: 1 } },
  },
} satisfies Meta<typeof IconButton>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** Default, pressed and disabled side by side. */
export const States: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='default, pressed, disabled'>
        <StoryRow>
          <IconButton
            icon={ArrowLeft}
            accessibilityLabel='Back'
          />
          <IconButton
            icon={ArrowLeft}
            accessibilityLabel='Back, pressed'
            showPressed
          />
          <IconButton
            icon={ArrowLeft}
            accessibilityLabel='Back, disabled'
            disabled
          />
        </StoryRow>
      </StorySection>
      <StorySection title='selected · default, pressed, disabled'>
        <StoryRow>
          <IconButton
            icon={LayoutGrid}
            accessibilityLabel='Card view'
            selected
          />
          <IconButton
            icon={LayoutGrid}
            accessibilityLabel='Card view, pressed'
            selected
            showPressed
          />
          <IconButton
            icon={LayoutGrid}
            accessibilityLabel='Card view, disabled'
            selected
            disabled
          />
        </StoryRow>
      </StorySection>
    </StoryScroll>
  ),
}

/** The icon colours the screens use: Back in textPrimary, History in textSubtle, Delete in iconSubtle. */
export const Colors: Story = {
  render: () => (
    <StoryScroll>
      <StoryRow>
        {colors.map((color) => (
          <View
            key={color}
            style={storyStyles.cell}
          >
            <IconButton
              icon={Pencil}
              accessibilityLabel={`Rename, ${color}`}
              color={color}
            />
            <Text
              variant='meta'
              tone='subtle'
            >
              {color}
            </Text>
          </View>
        ))}
      </StoryRow>
    </StoryScroll>
  ),
}

/** A toggle between two views: the active one is selected. Tap to switch. */
export const Selected: Story = {
  render: function SelectedStory() {
    const [view, setView] = useState<'cards' | 'list'>('cards')

    return (
      <StoryRow>
        <IconButton
          icon={LayoutGrid}
          accessibilityLabel='Card view'
          selected={view === 'cards'}
          onPress={() => setView('cards')}
        />
        <IconButton
          icon={List}
          accessibilityLabel='List view'
          selected={view === 'list'}
          onPress={() => setView('list')}
        />
      </StoryRow>
    )
  },
}

/** An app bar as the screens draw it: Back on the left, actions on the right. */
export const AppBar: Story = {
  render: () => (
    <View style={storyStyles.appBar}>
      <IconButton
        icon={ArrowLeft}
        accessibilityLabel='Back'
      />
      <Text
        variant='title'
        style={storyStyles.title}
      >
        Expense
      </Text>
      <IconButton
        icon={History}
        accessibilityLabel='History'
        color='textSubtle'
      />
      <IconButton
        icon={Settings}
        accessibilityLabel='Settings'
        color='textSubtle'
      />
      <IconButton
        icon={Trash2}
        accessibilityLabel='Delete expense'
        color='iconSubtle'
      />
    </View>
  ),
}

const storyStyles = StyleSheet.create((theme) => ({
  cell: {
    alignItems: 'center',
    gap: theme.spacing.xxs,
  },
  appBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  title: {
    flex: 1,
  },
}))
