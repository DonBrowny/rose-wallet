import { IconButton } from '@/ui/atoms/icon-button/icon-button'
import { Text } from '@/ui/atoms/text/text'
import { TextField } from '@/ui/atoms/text-field/text-field'
import { AppBar } from '@/ui/molecules/app-bar/app-bar'
import { EmptyState } from '@/ui/molecules/empty-state/empty-state'
import { MerchantRow } from '@/ui/molecules/merchant-row/merchant-row'
import { SectionLabel } from '@/ui/molecules/section-label/section-label'
import { ToastRoom } from '@/ui/molecules/toast/toast-room'
import type { CategoryLook } from '@/utils/category/category-look'
import { searchMerchants, type NamedMerchant } from '@/utils/merchant/find-merchants'
import { FlashList } from '@shopify/flash-list'
import { CircleAlert, CircleX, RotateCw, Search, Store } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { MERCHANTS_CLEAR_ICON_SIZE, styles } from './merchants-view.styles'

/** A merchant as the list shows it. */
export interface ListedMerchant extends NamedMerchant {
  look: CategoryLook
  /** "Food & dining", "3 categories", "Always ask". */
  category?: string
  /** Expenses, all time. */
  count: number
}

export interface MerchantsViewProps {
  /** "Merchants", or "Combine Swiggy with" to pick another one. */
  title: string
  /** In the order to show. Undefined while they load. */
  merchants?: ListedMerchant[]
  /** Those of `merchants` with a name like the one to combine: they come first, under a heading of their own. */
  similar?: ListedMerchant[]
  /** The merchants could not be loaded. */
  failed?: boolean
  onBack: () => void
  onOpen: (id: number) => void
  onRetry: () => void
  /** Opens with this typed in the search: for the gallery. */
  startQuery?: string
}

type Item =
  | { type: 'heading'; title: string; first: boolean }
  | { type: 'merchant'; merchant: ListedMerchant; otherName?: string }

function toItems(merchants: ListedMerchant[], similar: ListedMerchant[], query: string): Item[] {
  if (query.trim()) {
    return searchMerchants(query, merchants).map((found) => ({ type: 'merchant', ...found }))
  }
  const others = merchants
    .filter((merchant) => !similar.includes(merchant))
    .map((merchant): Item => ({ type: 'merchant', merchant }))
  if (similar.length === 0) return others
  return [
    { type: 'heading', title: 'Similar names', first: true },
    ...similar.map((merchant): Item => ({ type: 'merchant', merchant })),
    ...(others.length > 0 ? [{ type: 'heading', title: 'Other merchants', first: false } as const] : []),
    ...others,
  ]
}

/**
 * Settings › Merchants: a search over every merchant, each with its category and number of expenses. A row opens the
 * merchant. The same list picks the merchant to combine another with.
 */
export function MerchantsView({
  title,
  merchants,
  similar = [],
  failed = false,
  onBack,
  onOpen,
  onRetry,
  startQuery = '',
}: MerchantsViewProps) {
  const [query, setQuery] = useState(startQuery)

  function renderItem({ item }: { item: Item }) {
    if (item.type === 'heading') {
      return (
        <SectionLabel
          title={item.title}
          style={styles.heading(item.first)}
        />
      )
    }
    const { merchant, otherName } = item
    return (
      <MerchantRow
        testID={`merchants-row-${merchant.id}`}
        name={merchant.name}
        look={merchant.look}
        detail={otherName ? `Also ${otherName}` : merchant.category}
        count={merchant.count}
        onPress={() => onOpen(merchant.id)}
      />
    )
  }

  const items = merchants ? toItems(merchants, similar, query) : []

  return (
    <View style={styles.container}>
      <AppBar
        title={title}
        onBack={onBack}
      />
      {failed ? (
        <EmptyState
          testID='merchants-error'
          icon={CircleAlert}
          title='Something went wrong'
          text='Rose couldn’t load your merchants. Your expenses are safe on this phone. Try again, and if it keeps happening, restart the app.'
          actionLabel='Try again'
          actionIcon={RotateCw}
          onAction={onRetry}
          style={styles.state}
        />
      ) : merchants?.length === 0 ? (
        <EmptyState
          testID='merchants-empty'
          icon={Store}
          title='No merchants yet'
          text='The places in your messages, statements, payment screenshots and typed expenses show up here.'
          style={styles.state}
        />
      ) : merchants ? (
        <>
          <View style={styles.search}>
            <TextField
              testID='merchants-search'
              accessibilityLabel='Search merchants'
              placeholder='Search merchants'
              leadingIcon={Search}
              value={query}
              onChangeText={setQuery}
              autoCorrect={false}
              returnKeyType='search'
              trailing={
                query ? (
                  <IconButton
                    testID='merchants-search-clear'
                    icon={CircleX}
                    accessibilityLabel='Clear'
                    color='iconSubtle'
                    iconSize={MERCHANTS_CLEAR_ICON_SIZE}
                    onPress={() => setQuery('')}
                    style={styles.clear}
                  />
                ) : null
              }
            />
          </View>
          {items.length > 0 ? (
            <FlashList
              testID='merchants-list'
              data={items}
              renderItem={renderItem}
              keyExtractor={(item) => (item.type === 'heading' ? item.title : String(item.merchant.id))}
              getItemType={(item) => item.type}
              contentContainerStyle={styles.list}
              keyboardShouldPersistTaps='handled'
              keyboardDismissMode='on-drag'
              showsVerticalScrollIndicator={false}
              ListFooterComponent={ToastRoom}
            />
          ) : (
            <Text
              testID='merchants-no-match'
              variant='caption'
              tone='muted'
              accessibilityLiveRegion='polite'
              style={styles.noMatch}
            >
              No merchant matches “{query.trim()}”.
            </Text>
          )}
        </>
      ) : (
        <View style={styles.loading} />
      )}
    </View>
  )
}
