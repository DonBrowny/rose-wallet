import { StoryRow, StoryScroll, StorySection } from '@/gallery/story-layout'
import { SOURCES } from '@/theme/expense-tokens'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { SheetOption } from './sheet-option'

const meta = {
  title: 'Molecules/SheetOption',
  component: SheetOption,
  args: {
    icon: SOURCES.manual.icon,
    title: 'Type it in',
    description: 'Cash, splits, anything the bank misses',
    showPressed: false,
  },
  argTypes: {
    icon: { control: false },
  },
} satisfies Meta<typeof SheetOption>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. Tap the option to count presses. */
export const Playground: Story = {
  render: function PlaygroundStory(args) {
    const [presses, setPresses] = useState(0)

    return (
      <SheetOption
        {...args}
        title={presses ? `${args.title} · ${presses}` : args.title}
        onPress={() => setPresses((count) => count + 1)}
      />
    )
  },
}

/** The three options of the add expense sheet (screen 05). */
export const AddExpense: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='add an expense'>
        <View style={storyStyles.column}>
          <SheetOption
            icon={SOURCES.manual.icon}
            title='Type it in'
            description='Cash, splits, anything the bank misses'
          />
          <SheetOption
            icon={SOURCES.sms.icon}
            title='Scan messages'
            description='3 new bank alerts waiting'
          />
          <SheetOption
            icon={SOURCES.statement.icon}
            title='Import a statement'
            description='Excel or CSV, read on this phone'
          />
        </View>
      </StorySection>
    </StoryScroll>
  ),
}

/** Default and pressed side by side; and an option with only a title. */
export const States: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='default · pressed'>
        <StoryRow>
          <View style={storyStyles.cell}>
            <SheetOption
              icon={SOURCES.manual.icon}
              title='Type it in'
              description='Cash, splits'
            />
          </View>
          <View style={storyStyles.cell}>
            <SheetOption
              icon={SOURCES.manual.icon}
              title='Type it in'
              description='Cash, splits'
              showPressed
            />
          </View>
        </StoryRow>
      </StorySection>
      <StorySection title='title only'>
        <SheetOption
          icon={SOURCES.statement.icon}
          title='Import a statement'
        />
      </StorySection>
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create((theme) => ({
  column: {
    gap: theme.spacing.xs,
  },
  cell: {
    flex: 1,
  },
}))
