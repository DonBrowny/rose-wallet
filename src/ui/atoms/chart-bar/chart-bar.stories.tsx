import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { Text } from '@/ui/atoms/text/text'
import type { Meta, StoryObj } from '@storybook/react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { ChartBar } from './chart-bar'
import type { ChartBarState } from './chart-bar.styles'

const meta = {
  title: 'Atoms/ChartBar',
  component: ChartBar,
  args: {
    state: 'under',
    height: 70,
  },
  argTypes: {
    state: { control: 'select', options: ['under', 'over', 'current'] },
    height: { control: { type: 'range', min: 0, max: 110, step: 1 } },
  },
} satisfies Meta<typeof ChartBar>

export default meta

type Story = StoryObj<typeof meta>

interface Month {
  label: string
  state: ChartBarState
  height: number
}

// The Atoms board: under budget, over budget, current month.
const BOARD: Month[] = [
  { label: 'Jun', state: 'under', height: 70 },
  { label: 'Jul', state: 'over', height: 96 },
  { label: 'Aug', state: 'current', height: 58 },
]

// The History chart (design-handoff/html/screens/09-History.html): 116 high, the budget line 97 up.
const HISTORY: Month[] = [
  { label: 'Mar', state: 'under', height: 87 },
  { label: 'Apr', state: 'over', height: 100 },
  { label: 'May', state: 'under', height: 79 },
  { label: 'Jun', state: 'under', height: 95 },
  { label: 'Jul', state: 'over', height: 102 },
  { label: 'Aug', state: 'current', height: 62 },
]

/** Change the props in the controls panel. */
export const Playground: Story = {
  decorators: [
    (Story) => (
      <View style={storyStyles.boardBar}>
        <Story />
      </View>
    ),
  ],
}

/** The three states, 30 wide, with the month under each, as on the Atoms board. */
export const States: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='under · over · current'>
        <View style={storyStyles.boardChart}>
          {BOARD.map((month) => (
            <View
              key={month.label}
              style={storyStyles.boardColumn}
            >
              <ChartBar
                state={month.state}
                height={month.height}
                style={storyStyles.boardBar}
              />
              <Text
                variant='meta'
                tone='subtle'
              >
                {month.label}
              </Text>
            </View>
          ))}
        </View>
      </StorySection>
    </StoryScroll>
  ),
}

/** Six months on a common baseline under the budget line, as the History screen lays them out. */
export const History: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Last six months'>
        <View style={storyStyles.history}>
          <View style={storyStyles.budgetLine} />
          <View style={storyStyles.historyBars}>
            {HISTORY.map((month) => (
              <ChartBar
                key={month.label}
                state={month.state}
                height={month.height}
                style={storyStyles.historyBar}
              />
            ))}
          </View>
        </View>
        <View style={storyStyles.historyLabels}>
          {HISTORY.map((month) => (
            <Text
              key={month.label}
              variant='label'
              tone='subtle'
              align='center'
              style={storyStyles.historyLabel(month.state === 'current')}
            >
              {month.label}
            </Text>
          ))}
        </View>
      </StorySection>
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create((theme) => ({
  boardChart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 14,
    height: 110,
  },
  boardColumn: {
    alignItems: 'center',
    gap: 6,
  },
  boardBar: {
    width: 30,
  },
  history: {
    height: 116,
  },
  budgetLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 97,
    height: 1,
    backgroundColor: theme.colors.lineStrong,
  },
  historyBars: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 9,
  },
  historyBar: {
    flex: 1,
  },
  historyLabels: {
    flexDirection: 'row',
    gap: 9,
  },
  historyLabel: (current: boolean) => ({
    flex: 1,
    color: current ? theme.colors.brandOnSelected : theme.colors.textSubtle,
  }),
}))
