import { StoryRow, StoryScroll, StorySection } from '@/gallery/story-layout'
import { CATEGORIES, categoryColors, type CategoryKey } from '@/theme/expense-tokens'
import { Text } from '@/ui/atoms/text/text'
import type { Meta, StoryObj } from '@storybook/react-native'
import { ChevronRight, CircleAlert, History, Plus, Settings, ShieldCheck, TriangleAlert } from 'lucide-react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { Icon } from './icon'
import type { ColorToken } from './icon.styles'

const meta = {
  title: 'Atoms/Icon',
  component: Icon,
  args: {
    icon: ShieldCheck,
    color: 'textPrimary',
    size: 20,
  },
  argTypes: {
    // A component cannot be picked in the controls panel.
    icon: { control: false },
    color: {
      control: 'select',
      options: ['textPrimary', 'textMuted', 'iconSubtle', 'brandLink', 'positive', 'warningIcon', 'dangerIcon'],
    },
    size: { control: { type: 'number', min: 12, max: 48, step: 1 } },
  },
} satisfies Meta<typeof Icon>

export default meta

type Story = StoryObj<typeof meta>

const colors: ColorToken[] = [
  'textPrimary',
  'textSecondary',
  'textMuted',
  'iconSubtle',
  'brand',
  'brandLink',
  'positive',
  'warningIcon',
  'dangerIcon',
]

/** Change the props in the controls panel. */
export const Playground: Story = {}

/** The sizes the screens draw. The line width scales with the size. */
export const Sizes: Story = {
  render: () => (
    <StoryScroll>
      {[13, 16, 18, 20, 24].map((size) => (
        <StorySection
          key={size}
          title={`${size} dp`}
        >
          <StoryRow>
            {[Plus, History, Settings, ChevronRight].map((glyph, index) => (
              <Icon
                key={index}
                icon={glyph}
                size={size}
              />
            ))}
          </StoryRow>
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

/** A theme colour by name. */
export const Colors: Story = {
  render: () => (
    <StoryScroll>
      {colors.map((color) => (
        <StorySection
          key={color}
          title={color}
        >
          <StoryRow>
            <Icon
              icon={ShieldCheck}
              color={color}
            />
            <Icon
              icon={color.startsWith('danger') ? CircleAlert : TriangleAlert}
              color={color}
            />
          </StoryRow>
        </StorySection>
      ))}
    </StoryScroll>
  ),
}

/** Category colours are not in theme.colors: pass a function of the theme. */
export const CategoryColors: Story = {
  render: () => (
    <StoryScroll>
      {(Object.keys(CATEGORIES) as CategoryKey[]).map((key) => (
        <View
          key={key}
          style={storyStyles.categoryRow}
        >
          <View style={storyStyles.tile(key)}>
            <Icon
              icon={CATEGORIES[key].icon}
              color={(theme) => categoryColors(theme, key).icon}
            />
          </View>
          <Text variant='body'>{CATEGORIES[key].label}</Text>
        </View>
      ))}
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create((theme) => ({
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  tile: (key: CategoryKey) => ({
    width: 38,
    height: 38,
    borderRadius: theme.radius.tile,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: categoryColors(theme, key).tint,
  }),
}))
