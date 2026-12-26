import { CategoryTile } from '@/ui/atoms/category-tile/category-tile'
import { IconButton } from '@/ui/atoms/icon-button/icon-button'
import { Surface } from '@/ui/atoms/surface/surface'
import { TextButton } from '@/ui/atoms/text-button/text-button'
import { Text } from '@/ui/atoms/text/text'
import { AppBar } from '@/ui/molecules/app-bar/app-bar'
import { expenseCount } from '@/ui/molecules/category-manage-row/category-manage-row'
import { EmptyState } from '@/ui/molecules/empty-state/empty-state'
import { RadioList, type RadioOption } from '@/ui/molecules/radio-list/radio-list'
import { SectionLabel } from '@/ui/molecules/section-label/section-label'
import { SettingsRow } from '@/ui/molecules/settings-row/settings-row'
import { ToastRoom } from '@/ui/molecules/toast/toast-room'
import { ConfirmDialog } from '@/ui/organisms/confirm-dialog/confirm-dialog'
import {
  newSpendsWording,
  RecategoriseSheet,
  type PickerCategory,
} from '@/ui/organisms/recategorise-sheet/recategorise-sheet'
import { RenameMerchantSheet } from '@/ui/organisms/rename-merchant-sheet/rename-merchant-sheet'
import type { CategoryLook } from '@/utils/category/category-look'
import type { MerchantCategorySetting } from '@/utils/expense/sure-category'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { merchantNameFromKey } from '@/utils/merchant/merchant-name-from-key'
import { CircleAlert, GitMerge, Pencil, RotateCw, X } from 'lucide-react-native'
import { useState } from 'react'
import { ScrollView, View } from 'react-native'
import { REMOVE_ICON_SIZE, styles } from './merchant-view.styles'

/** A merchant as its page shows it. */
export interface MerchantDetails {
  name: string
  look: CategoryLook
  /** Expenses, all time, and what they add up to. */
  count: number
  total: number
  setting: MerchantCategorySetting
  /** The category Rose has learned for all of its spends, or null while it may ask. */
  learned: string | null
  /** The keys of its other names. */
  otherNames: readonly string[]
}

export interface MerchantViewProps {
  /** Undefined while it loads. */
  merchant?: MerchantDetails
  /** Every category, for "Always the same". */
  categories: PickerCategory[]
  /** It could not be loaded. */
  failed?: boolean
  /** It is not there: combined with another one meanwhile. */
  missing?: boolean
  onSetting: (setting: MerchantCategorySetting) => void
  onCreateCategory?: (name: string) => Promise<PickerCategory>
  onRename: (name: string) => void
  /** Combine with another merchant: opens the list to pick it from. */
  onCombine: () => void
  /** After the user confirms: the key of the other name to remove. */
  onRemoveName: (key: string) => void
  onBack: () => void
  onRetry: () => void
}

type SettingKind = 'automatic' | 'category' | 'always-ask'

function settingKind(setting: MerchantCategorySetting): SettingKind {
  return typeof setting === 'object' ? 'category' : setting
}

function settingOptions({ learned }: MerchantDetails, chosen?: string): RadioOption<SettingKind>[] {
  return [
    {
      value: 'automatic',
      label: 'Automatic',
      detail: learned
        ? `${learned}, learned from past expenses`
        : 'Learned from past expenses. Rose asks when it isn’t sure',
    },
    {
      value: 'category',
      label: 'Always the same',
      detail: chosen ? `${chosen} · tap to change` : 'You choose the category',
    },
    { value: 'always-ask', label: 'Always ask', detail: 'For places you use for many things' },
  ]
}

/**
 * A merchant (Settings › Merchants): its name and expenses, the category for its new spends, its other names, each of
 * which can be removed, and the way to combine it with another one. Every change is saved at once.
 */
export function MerchantView({
  merchant,
  failed = false,
  missing = false,
  onBack,
  onRetry,
  onRename,
  ...rest
}: MerchantViewProps) {
  const [isRenaming, setIsRenaming] = useState(false)

  return (
    <View style={styles.container}>
      <AppBar
        title='Merchant'
        onBack={onBack}
        right={
          merchant ? (
            <TextButton
              testID='merchant-rename'
              label='Rename'
              icon={Pencil}
              accessibilityLabel={`Rename ${merchant.name}`}
              onPress={() => setIsRenaming(true)}
              style={styles.rename}
            />
          ) : null
        }
      />
      {failed || missing ? (
        <EmptyState
          testID='merchant-error'
          icon={CircleAlert}
          title={failed ? 'Something went wrong' : 'This merchant is gone'}
          text={
            failed
              ? 'Rose couldn’t load this merchant. Your expenses are safe on this phone. Try again, and if it keeps happening, restart the app.'
              : 'It may have been combined with another one. Go back to see your merchants.'
          }
          actionLabel={failed ? 'Try again' : 'Back to merchants'}
          actionIcon={failed ? RotateCw : undefined}
          onAction={failed ? onRetry : onBack}
          style={styles.state}
        />
      ) : merchant ? (
        <>
          <Details
            {...rest}
            merchant={merchant}
          />
          <RenameMerchantSheet
            visible={isRenaming}
            name={merchant.name}
            onClose={() => setIsRenaming(false)}
            onRename={onRename}
          />
        </>
      ) : (
        <View style={styles.loading} />
      )}
    </View>
  )
}

type DetailsProps = Pick<
  MerchantViewProps,
  'categories' | 'onSetting' | 'onCreateCategory' | 'onCombine' | 'onRemoveName'
> & { merchant: MerchantDetails }

function Details({ merchant, categories, onSetting, onCreateCategory, onCombine, onRemoveName }: DetailsProps) {
  const [isChoosing, setIsChoosing] = useState(false)
  // The other name whose Remove was tapped. The dialog still says it while it fades out.
  const [removing, setRemoving] = useState('')
  const [isConfirming, setIsConfirming] = useState(false)
  const { name, setting, otherNames } = merchant
  const chosenId = typeof setting === 'object' ? setting.categoryId : null

  function choose(kind: SettingKind) {
    if (kind === 'category') setIsChoosing(true)
    else if (kind !== setting) onSetting(kind)
  }

  function askRemove(key: string) {
    setRemoving(key)
    setIsConfirming(true)
  }

  function confirmRemove() {
    setIsConfirming(false)
    onRemoveName(removing)
  }

  return (
    <>
      <ScrollView
        testID='merchant-page'
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <Surface style={styles.header}>
          <CategoryTile
            look={merchant.look}
            size={46}
          />
          <View
            accessible
            style={styles.headerText}
          >
            <Text
              variant='title'
              weight='semibold'
            >
              {name}
            </Text>
            <Text
              variant='meta'
              tone='subtle'
              style={styles.headerDetail}
            >
              {merchant.count > 0
                ? `${expenseCount(merchant.count)} · ${formatCurrency(merchant.total, !Number.isInteger(merchant.total))}`
                : 'No expenses yet'}
            </Text>
          </View>
        </Surface>
        <View style={styles.section}>
          <SectionLabel title='Category for new spends' />
          <RadioList
            testID='merchant-setting'
            accessibilityLabel='Category for new spends'
            options={settingOptions(merchant, categories.find(({ id }) => id === chosenId)?.name)}
            value={settingKind(setting)}
            onChange={choose}
          />
        </View>
        {otherNames.length > 0 ? (
          <View style={styles.section}>
            <SectionLabel title='Other names' />
            <Surface testID='merchant-names'>
              {otherNames.map((key, index) => (
                <View
                  key={key}
                  style={styles.name(index > 0)}
                >
                  <View style={styles.nameText}>
                    <Text>{merchantNameFromKey(key)}</Text>
                  </View>
                  <IconButton
                    testID={`merchant-name-remove-${index}`}
                    icon={X}
                    iconSize={REMOVE_ICON_SIZE}
                    color='iconSubtle'
                    accessibilityLabel={`Remove ${merchantNameFromKey(key)}`}
                    onPress={() => askRemove(key)}
                  />
                </View>
              ))}
            </Surface>
          </View>
        ) : null}
        <SettingsRow
          testID='merchant-combine'
          framed
          icon={GitMerge}
          title='Combine with another merchant'
          subtitle='When two names are the same place'
          onPress={onCombine}
        />
        <ToastRoom />
      </ScrollView>
      <RecategoriseSheet
        visible={isChoosing}
        merchantName={name}
        categories={categories}
        currentCategoryId={chosenId}
        pastExpenseCount={null}
        wording={newSpendsWording(name)}
        onClose={() => setIsChoosing(false)}
        onCreateCategory={onCreateCategory}
        onMove={(categoryId) => onSetting({ categoryId })}
      />
      <ConfirmDialog
        testID='merchant-remove-dialog'
        visible={isConfirming}
        onClose={() => setIsConfirming(false)}
        onConfirm={confirmRemove}
        destructive
        title={`Remove ${merchantNameFromKey(removing)}?`}
        message={`New spends with this name no longer go to ${name}. Expenses already recorded there stay.`}
        confirmLabel='Remove'
      />
    </>
  )
}
