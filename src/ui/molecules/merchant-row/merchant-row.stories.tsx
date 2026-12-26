import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { STORY_LONG_MERCHANTS, STORY_MERCHANTS } from '@/gallery/story-merchants'
import type { Meta, StoryObj } from '@storybook/react-native'
import { MerchantRow } from './merchant-row'

const [SWIGGY, PAYTM, , , AMAZON, , , HANDLE, UNUSED] = STORY_MERCHANTS

const meta = {
  title: 'Molecules/MerchantRow',
  component: MerchantRow,
  args: {
    name: SWIGGY.name,
    look: SWIGGY.look,
    detail: SWIGGY.category,
    count: SWIGGY.count,
    showPressed: false,
    onPress: () => {},
  },
  argTypes: { look: { control: false } },
} satisfies Meta<typeof MerchantRow>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** One category, always asked, several categories, none, no expenses, pressed, and a long name. */
export const States: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='category · always ask · several · none · unused · pressed · long'>
        {[SWIGGY, PAYTM, AMAZON, HANDLE, UNUSED].map(({ id, name, look, category, count }) => (
          <MerchantRow
            key={id}
            name={name}
            look={look}
            detail={category}
            count={count}
            onPress={() => {}}
          />
        ))}
        <MerchantRow
          name={SWIGGY.name}
          look={SWIGGY.look}
          detail='Also Bundl Technologies'
          count={SWIGGY.count}
          showPressed
          onPress={() => {}}
        />
        <MerchantRow
          name={STORY_LONG_MERCHANTS[0].name}
          look={STORY_LONG_MERCHANTS[0].look}
          detail={STORY_LONG_MERCHANTS[0].category}
          count={STORY_LONG_MERCHANTS[0].count}
          onPress={() => {}}
        />
      </StorySection>
    </StoryScroll>
  ),
}
