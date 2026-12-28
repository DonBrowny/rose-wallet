import { STORY_OWN_CATEGORIES } from '@/gallery/story-categories'
import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { CATEGORIES } from '@/theme/expense-tokens'
import { tokenLook, UNCATEGORIZED_LOOK } from '@/utils/category/category-look'
import type { Meta, StoryObj } from '@storybook/react-native'
import { CategoryChoiceRow } from './category-choice-row'

const noop = () => {}

const meta = {
  title: 'Molecules/CategoryChoiceRow',
  component: CategoryChoiceRow,
  args: {
    name: 'Food & dining',
    look: tokenLook(CATEGORIES.food),
    reason: 'Your usual for this merchant',
    onPress: noop,
  },
  argTypes: { look: { control: false } },
} satisfies Meta<typeof CategoryChoiceRow>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

const LONG = STORY_OWN_CATEGORIES[3]

export const States: Story = {
  render: (args) => (
    <StoryScroll>
      <StorySection title='default'>
        <CategoryChoiceRow {...args} />
      </StorySection>
      <StorySection title='no category, no reason'>
        <CategoryChoiceRow
          name='Uncategorized'
          look={UNCATEGORIZED_LOOK}
          onPress={noop}
        />
      </StorySection>
      <StorySection title='a long name'>
        <CategoryChoiceRow
          {...args}
          name={LONG.name}
          look={LONG.look}
        />
      </StorySection>
    </StoryScroll>
  ),
}
