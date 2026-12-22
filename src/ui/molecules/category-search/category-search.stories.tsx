import { STORY_SEARCH_CATEGORIES } from '@/gallery/story-categories'
import { StoryScroll, StorySection } from '@/gallery/story-layout'
import { categoryLook } from '@/utils/category/category-look'
import type { Meta, StoryObj } from '@storybook/react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { CategorySearch, type CategorySearchProps } from './category-search'

const noop = () => {}

const LONG = {
  id: 20,
  name: 'Kids school uniforms',
  look: categoryLook({ name: 'Kids school uniforms', icon: null, colorSlot: 9 }),
  expenseCount: 12345,
  lastUsed: Date.UTC(2026, 11, 15),
}

const meta = {
  title: 'Molecules/CategorySearch',
  component: CategorySearch,
  args: {
    query: '',
    onChangeQuery: noop,
    categories: STORY_SEARCH_CATEGORIES,
    selectedId: 11,
    onChoose: noop,
    onCreate: noop,
    showRecent: true,
    autoFocus: false,
  },
  argTypes: { categories: { control: false } },
  render: (args) => (
    <View style={storyStyles.frame}>
      <CategorySearch {...args} />
    </View>
  ),
} satisfies Meta<typeof CategorySearch>

export default meta

type Story = StoryObj<typeof meta>

function Interactive(args: CategorySearchProps) {
  const [query, setQuery] = useState(args.query)
  const [selectedId, setSelectedId] = useState(args.selectedId)
  const [categories, setCategories] = useState(args.categories)

  return (
    <CategorySearch
      {...args}
      categories={categories}
      query={query}
      onChangeQuery={setQuery}
      selectedId={selectedId}
      onChoose={(id) => {
        setSelectedId(id)
        setQuery('')
      }}
      onCreate={(name) => {
        const id = categories.length + 100
        setCategories([...categories, { id, name, look: categoryLook({ name, icon: null, colorSlot: 2 }) }])
        setSelectedId(id)
        setQuery('')
      }}
    />
  )
}

/** Type, choose and create: the list follows. */
export const Playground: Story = {
  render: (args) => (
    <View style={storyStyles.frame}>
      <Interactive {...args} />
    </View>
  ),
}

/** Before typing: the five used most lately, the chosen one (Other, never used lately) first, with its check. */
export const Recent: Story = {}

/** Before typing, with a recent one chosen: it keeps its place. */
export const RecentChosen: Story = { args: { selectedId: 3 } }

/** 71: "Pet care" typed. Create it first, then Pets and Personal care with their expenses. */
export const Typing: Story = { args: { query: 'Pet care', testOnly_focused: true } }

/** A name a category has, in other capitals: never offered as Create; that category comes first. */
export const ExactName: Story = { args: { query: 'pets', testOnly_focused: true } }

/** A known name gets its icon, not a letter, and the line says so. */
export const KnownName: Story = { args: { query: 'Utilities', testOnly_focused: true } }

/** Nothing close: only Create. */
export const NoMatch: Story = { args: { query: 'Zoo', testOnly_focused: true } }

/** Nothing close and nothing to create (Uncategorized is reserved): a line says nothing matches. */
export const NothingFound: Story = { args: { query: 'Uncategorized', testOnly_focused: true } }

/** A picker that cannot make categories: matches only. */
export const WithoutCreate: Story = { args: { query: 'Pet care', onCreate: undefined } }

/** Chips mode: nothing shows until a letter is typed. */
export const WithoutRecent: Story = { args: { showRecent: false } }

/** The longest name, a large count, typed and listed, at 360 dp wide (320 inside a sheet's padding). */
export const Narrow: Story = {
  render: () => (
    <StoryScroll>
      <StorySection title='At 360 dp wide · before typing'>
        <View style={storyStyles.narrow}>
          <CategorySearch
            query=''
            onChangeQuery={noop}
            categories={[LONG, ...STORY_SEARCH_CATEGORIES]}
            selectedId={LONG.id}
            onChoose={noop}
            onCreate={noop}
          />
        </View>
      </StorySection>
      <StorySection title='At 360 dp wide · typing'>
        <View style={storyStyles.narrow}>
          <CategorySearch
            query='Kids school uniform'
            onChangeQuery={noop}
            categories={[LONG, ...STORY_SEARCH_CATEGORIES]}
            selectedId={null}
            onChoose={noop}
            onCreate={noop}
          />
        </View>
      </StorySection>
    </StoryScroll>
  ),
}

const storyStyles = StyleSheet.create((theme) => ({
  frame: {
    padding: theme.spacing.lg,
  },
  narrow: {
    width: 320,
  },
}))
