import { Icon } from '@/ui/atoms/icon/icon'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import { TextButton } from '@/ui/atoms/text-button/text-button'
import { AppBar } from '@/ui/molecules/app-bar/app-bar'
import { CategoryManageRow } from '@/ui/molecules/category-manage-row/category-manage-row'
import { EmptyState } from '@/ui/molecules/empty-state/empty-state'
import { ToastRoom } from '@/ui/molecules/toast/toast-room'
import type { CategoryKind } from '@/utils/category/category-kind'
import type { CategoryLook } from '@/utils/category/category-look'
import { ChevronRight, CircleAlert, LayoutGrid, Plus, RotateCw } from 'lucide-react-native'
import { Pressable, ScrollView, View } from 'react-native'
import { MANAGE_LINK_CHEVRON_SIZE, MANAGE_LINK_ICON_SIZE, styles } from './categories-manage-view.styles'

/** A category as Settings › Categories lists it. */
export interface ManagedCategory {
  id: number
  name: string
  look: CategoryLook
  kind: CategoryKind
  /** Expenses, all time. */
  count: number
  onStrip: boolean
}

export interface CategoriesManageViewProps {
  /** Every category, in the order they were made. Undefined while they load. */
  categories?: ManagedCategory[]
  /** The categories could not be loaded. */
  failed?: boolean
  onBack: () => void
  /** "+ New": Edit category, empty. */
  onNew: () => void
  /** The Home strip link: Home strip categories (57). */
  onHomeStrip: () => void
  /** A row: Edit category for it. Other has none. */
  onEdit: (id: number) => void
  onRetry: () => void
}

const STRIP_SENTENCE = [
  '',
  ' One of them sits on the Home strip.',
  ' Two of them sit on the Home strip.',
  ' Three of them sit on the Home strip.',
  ' Four of them sit on the Home strip.',
]

/**
 * Settings › Categories (72): a link to the Home strip, then the user's own categories and the built-in ones, each
 * with its number of expenses. A row opens Edit category; "+ New" makes one.
 */
export function CategoriesManageView({
  categories,
  failed = false,
  onBack,
  onNew,
  onHomeStrip,
  onEdit,
  onRetry,
}: CategoriesManageViewProps) {
  return (
    <View style={styles.container}>
      <AppBar
        title='Categories'
        onBack={onBack}
        right={
          categories ? (
            <TextButton
              testID='categories-manage-new'
              label='New'
              icon={Plus}
              accessibilityLabel='New category'
              onPress={onNew}
              style={styles.new}
            />
          ) : null
        }
      />
      {failed ? (
        <EmptyState
          testID='categories-manage-error'
          icon={CircleAlert}
          title='Something went wrong'
          text='Rose couldn’t load your categories. Your expenses are safe on this phone. Try again, and if it keeps happening, restart the app.'
          actionLabel='Try again'
          actionIcon={RotateCw}
          onAction={onRetry}
          style={styles.state}
        />
      ) : categories ? (
        <Lists
          categories={categories}
          onHomeStrip={onHomeStrip}
          onEdit={onEdit}
        />
      ) : (
        <View style={styles.loading} />
      )}
    </View>
  )
}

function Lists({
  categories,
  onHomeStrip,
  onEdit,
}: Pick<CategoriesManageViewProps, 'onHomeStrip' | 'onEdit'> & { categories: ManagedCategory[] }) {
  const strip = categories.filter((category) => category.onStrip)
  const yours = categories.filter((category) => category.kind === 'yours')
  // Other last: it is where the others' expenses go.
  const builtIn = [
    ...categories.filter((category) => category.kind === 'builtIn'),
    ...categories.filter((category) => category.kind === 'fixed'),
  ]

  return (
    <ScrollView
      testID='categories-manage-list'
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.content}
    >
      <Text
        variant='caption'
        tone='muted'
        paragraph
        style={styles.intro}
      >
        Tap one to rename it, or change its icon and colour.{STRIP_SENTENCE[strip.length] ?? ''}
      </Text>
      <Pressable
        testID='categories-manage-strip'
        accessibilityRole='button'
        accessibilityLabel={['Home strip', ...strip.map((category) => category.name)].join(', ')}
        onPress={onHomeStrip}
        style={({ pressed }) => styles.link(pressed)}
      >
        <Icon
          icon={LayoutGrid}
          size={MANAGE_LINK_ICON_SIZE}
          color='brandLink'
        />
        <View style={styles.linkText}>
          <Text weight='medium'>Home strip</Text>
          <Text
            variant='meta'
            tone='muted'
            numberOfLines={2}
            style={styles.linkSubtitle}
          >
            {strip.length > 0 ? strip.map((category) => category.name).join(' · ') : 'None yet · choose four for Home'}
          </Text>
        </View>
        <Icon
          icon={ChevronRight}
          size={MANAGE_LINK_CHEVRON_SIZE}
          color='brandLink'
        />
      </Pressable>
      <Label title='Yours' />
      {yours.length > 0 ? (
        <Rows
          testID='categories-manage-yours'
          categories={yours}
          onEdit={onEdit}
        />
      ) : (
        <Surface
          testID='categories-manage-yours-none'
          tone='inset'
          dashed
          style={styles.none}
        >
          <Text
            variant='caption'
            tone='muted'
            paragraph
          >
            None yet. Tap New to make one, with its own icon and colour.
          </Text>
        </Surface>
      )}
      {builtIn.length > 0 ? (
        <>
          <Label title='Built in' />
          <Rows
            testID='categories-manage-built-in'
            categories={builtIn}
            onEdit={onEdit}
          />
        </>
      ) : null}
      <ToastRoom />
    </ScrollView>
  )
}

function Label({ title }: { title: string }) {
  return (
    <Text
      variant='label'
      tone='subtle'
      accessibilityRole='header'
      style={styles.label}
    >
      {title}
    </Text>
  )
}

function Rows({
  categories,
  onEdit,
  testID,
}: Pick<CategoriesManageViewProps, 'onEdit'> & { categories: ManagedCategory[]; testID: string }) {
  return (
    <Surface
      testID={testID}
      style={styles.card}
    >
      {categories.map((category, index) => (
        <CategoryManageRow
          key={category.id}
          testID={`categories-manage-row-${category.id}`}
          name={category.name}
          look={category.look}
          count={category.count}
          onStrip={category.onStrip}
          divider={index > 0}
          onPress={category.kind === 'fixed' ? undefined : () => onEdit(category.id)}
        />
      ))}
    </Surface>
  )
}
