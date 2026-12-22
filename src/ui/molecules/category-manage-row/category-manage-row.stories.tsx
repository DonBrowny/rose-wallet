import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { CATEGORIES } from '@/theme/expense-tokens'
import { Surface } from '@/ui/atoms/surface/surface'
import { categoryLook, OTHER_LOOK, tokenLook } from '@/utils/category/category-look'
import type { Meta, StoryObj } from '@storybook/react-native'
import { StyleSheet } from 'react-native-unistyles'
import { CategoryManageRow } from './category-manage-row'

const meta = {
  title: 'Molecules/CategoryManageRow',
  component: CategoryManageRow,
  args: {
    name: 'Pets',
    look: categoryLook({ name: 'Pets', icon: null, colorSlot: 6 }),
    count: 1,
    onStrip: false,
    divider: false,
    showPressed: false,
    onPress: () => {},
  },
  argTypes: { look: { control: false } },
} satisfies Meta<typeof CategoryManageRow>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {
  render: (args) => (
    <Surface style={storyStyles.card}>
      <CategoryManageRow {...args} />
    </Surface>
  ),
}

/** A letter, an icon, on the Home strip, pressed, Other (no chevron), a long name and a large count, in one card. */
export const States: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='letter · icon · home strip · pressed · other · long'>
        <Surface style={storyStyles.card}>
          <CategoryManageRow
            testID='manage-row-letter'
            name='Pets'
            look={categoryLook({ name: 'Pets', icon: null, colorSlot: 6 })}
            count={1}
            onPress={() => {}}
          />
          <CategoryManageRow
            name='Dairy'
            look={categoryLook({ name: 'Dairy', icon: 'droplet', colorSlot: 2 })}
            count={6}
            divider
            onPress={() => {}}
          />
          <CategoryManageRow
            testID='manage-row-strip'
            name={CATEGORIES.food.label}
            look={tokenLook(CATEGORIES.food)}
            count={84}
            onStrip
            divider
            onPress={() => {}}
          />
          <CategoryManageRow
            testID='manage-row-pressed'
            name={CATEGORIES.grocery.label}
            look={tokenLook(CATEGORIES.grocery)}
            count={61}
            divider
            showPressed
            onPress={() => {}}
          />
          <CategoryManageRow
            testID='manage-row-other'
            name='Other'
            look={OTHER_LOOK}
            count={0}
            divider
          />
          <CategoryManageRow
            name='Weekend trips with fa'
            look={categoryLook({ name: 'Weekend trips with fa', icon: 'plane', colorSlot: 5 })}
            count={123456}
            onStrip
            divider
            onPress={() => {}}
          />
        </Surface>
      </StorySection>
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create(() => ({
  card: {
    alignSelf: 'stretch',
  },
}))
