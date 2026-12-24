import { Text } from '@/ui/atoms/text/text'
import { Fab } from '@/ui/atoms/fab/fab'
import { Surface } from '@/ui/atoms/surface/surface'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useRef } from 'react'
import { Pressable, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { CoachmarkLayer, type CoachmarkLayerProps, type ViewRef } from './coachmark-layer'

const noop = () => {}

type TipArgs = Omit<CoachmarkLayerProps, 'ref' | 'anchor' | 'anchorRadius' | 'testID'>

const FORMATS_TIP: TipArgs = {
  title: 'About message formats',
  text: 'Each card groups bank SMS that share one layout. Teach Rose to read one, and every message like it is read the same way.',
  step: 1,
  steps: 2,
  nextLabel: 'Next',
  anchorLabel: 'UPI payment',
  onAnchorPress: noop,
  onNext: noop,
  onSkip: noop,
}

const ADD_TIP: TipArgs = {
  ...FORMATS_TIP,
  title: 'Add an expense',
  text: 'Tap + to type one in: cash, a split bill, anything the bank doesn’t message you about.',
  step: 2,
  nextLabel: 'Got it',
  anchorLabel: 'Add an expense',
}

interface ExampleProps extends TipArgs {
  element: 'card' | 'fab'
  width?: number
  height?: number
}

/** A screen with one element and the layer over it. */
function Example({ element, width, height = 640, ...tip }: ExampleProps) {
  const anchor = useRef<ViewRef>(null)

  return (
    <View
      testID='coachmark-frame'
      style={storyStyles.screen(width, height)}
    >
      <Text>The screen behind the tip</Text>
      {element === 'card' ? (
        <Pressable
          ref={anchor}
          testID='coachmark-element'
          accessibilityRole='button'
          style={storyStyles.cardPlace}
        >
          <Surface style={storyStyles.card}>
            <Text weight='medium'>UPI payment</Text>
          </Surface>
        </Pressable>
      ) : (
        <Fab
          ref={anchor}
          testID='coachmark-element'
          accessibilityLabel='Add an expense'
          style={storyStyles.fab}
        />
      )}
      <CoachmarkLayer
        {...tip}
        testID='coachmark'
        anchor={anchor}
        anchorRadius={element === 'card' ? 'md' : 'fab'}
      />
    </View>
  )
}

const meta = {
  title: 'Organisms/CoachmarkLayer',
  component: Example,
  args: { ...FORMATS_TIP, element: 'card' },
  parameters: { controls: { include: ['title', 'text', 'nextLabel'] } },
} satisfies Meta<typeof Example>

export default meta

type Story = StoryObj<typeof meta>

/** Under a card, as 63. */
export const UnderCard: Story = {}

/** Over the add button, as 64. */
export const OverAddButton: Story = { args: { ...ADD_TIP, element: 'fab' } }

/** 360 dp wide. */
export const UnderCardNarrow: Story = { args: { width: 360 } }

export const OverAddButtonNarrow: Story = { args: { ...ADD_TIP, element: 'fab', width: 360 } }

/** A screen so low that the text does not fit beside the card: it scrolls, and the card stays clear. */
export const LittleRoom: Story = { args: { width: 360, height: 370 } }

const storyStyles = StyleSheet.create((theme) => ({
  screen: (width: number | undefined, height: number) => ({
    width,
    height,
    padding: theme.spacing.lg,
    backgroundColor: theme.colors.bgScreen,
  }),
  cardPlace: {
    marginTop: theme.spacing.lg,
  },
  card: {
    height: 140,
    padding: theme.spacing.md,
  },
  fab: {
    position: 'absolute',
    right: theme.spacing.lg,
    bottom: theme.spacing.xl,
  },
}))
