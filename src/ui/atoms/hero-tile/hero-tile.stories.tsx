import { StoryRow, StoryScroll, StorySection } from '@/gallery/story-layout'
import { CATEGORIES } from '@/theme/expense-tokens'
import { tokenLook } from '@/utils/category/category-look'
import { CategoryTile } from '@/ui/atoms/category-tile/category-tile'
import type { Meta, StoryObj } from '@storybook/react-native'
import { CircleAlert, CircleCheck, Inbox, Lock } from 'lucide-react-native'
import { HeroTile } from './hero-tile'

const meta = {
  title: 'Atoms/HeroTile',
  component: HeroTile,
  args: {
    icon: Lock,
    tone: 'brand',
    size: 52,
  },
  argTypes: {
    icon: { control: false },
    tone: { control: 'select', options: ['brand', 'neutral', 'positive', 'warning'] },
    size: { control: 'select', options: [52, 56] },
  },
} satisfies Meta<typeof HeroTile>

export default meta

type Story = StoryObj<typeof meta>

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** The onboarding hero beside a category tile, as on the Atoms board (36 dp: DESIGN-TODO item 13). */
export const Board: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='Onboarding hero · category tile'>
        <StoryRow>
          <HeroTile icon={Lock} />
          <CategoryTile look={tokenLook(CATEGORIES.food)} />
        </StoryRow>
      </StorySection>
    </StoryScroll>
  ),
}

/** The tones the screens draw: brand at 52 dp, the states at 56. */
export const Tones: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='brand · 52 · onboarding'>
        <HeroTile icon={Lock} />
      </StorySection>
      <StorySection title='neutral · 56 · empty, locked, error'>
        <StoryRow>
          <HeroTile
            icon={Inbox}
            tone='neutral'
            size={56}
          />
          <HeroTile
            icon={Lock}
            tone='neutral'
            size={56}
          />
          <HeroTile
            icon={CircleAlert}
            tone='neutral'
            size={56}
          />
        </StoryRow>
      </StorySection>
      <StorySection title='positive · 56 · import done'>
        <HeroTile
          icon={CircleCheck}
          tone='positive'
          size={56}
        />
      </StorySection>
      <StorySection title='warning · 56 · import failed'>
        <HeroTile
          icon={CircleAlert}
          tone='warning'
          size={56}
        />
      </StorySection>
    </StoryScroll>
  ),
}
