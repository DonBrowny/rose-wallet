import { CategoryChip } from '@/components/category-chip/category-chip'
import { Button } from '@/components/ui/button/button'
import { Card } from '@/components/ui/card/card'
import { Input } from '@/components/ui/input/input'
import { Text } from '@/components/ui/text/text'
import type { MerchantReviewItem, MerchantSuggestionOption } from '@/services/statement-import/import-merchant-review'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { Check, Pencil } from 'lucide-react-native'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'
import { styles } from './merchant-review-card.styles'

interface MerchantReviewCardProps {
  item: MerchantReviewItem
  /** Categories offered as chips; any other can be typed. */
  categories: string[]
  onCategorize: (categoryName: string) => Promise<void>
  onMerge: (into: MerchantSuggestionOption) => Promise<void>
  onRename: (name: string) => Promise<void>
}

/** One merchant the import left without a category: set its category, rename it, or merge it. */
export function MerchantReviewCard({ item, categories, onCategorize, onMerge, onRename }: MerchantReviewCardProps) {
  const { theme } = useUnistyles()
  const [isRenaming, setIsRenaming] = useState(false)
  const [nameDraft, setNameDraft] = useState(item.name)
  const [customCategory, setCustomCategory] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const suggestion = item.suggestions[0]
  const offered =
    item.categoryName && !categories.includes(item.categoryName) ? [...categories, item.categoryName] : categories

  async function run(action: () => Promise<void>) {
    setIsBusy(true)
    setError(null)
    try {
      await action()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
    } finally {
      setIsBusy(false)
    }
  }

  function saveName() {
    const trimmed = nameDraft.trim()
    if (!trimmed || trimmed === item.name) {
      setIsRenaming(false)
      return
    }
    run(async () => {
      await onRename(trimmed)
      setIsRenaming(false)
    })
  }

  function addCustomCategory() {
    const trimmed = customCategory.trim()
    if (!trimmed) return
    run(async () => {
      await onCategorize(trimmed)
      setCustomCategory('')
    })
  }

  return (
    <Card
      style={styles.card}
      testID={`merchant-review-${item.merchantId}`}
    >
      <View style={styles.header}>
        {isRenaming ? (
          <Input
            testID='merchant-name-input'
            value={nameDraft}
            onChangeText={setNameDraft}
            onSubmitEditing={saveName}
            autoFocus
            containerStyle={styles.nameInput}
          />
        ) : (
          <View style={styles.title}>
            <Text
              variant='pMdBold'
              numberOfLines={1}
            >
              {item.mergedInto ? item.importedName : item.name}
            </Text>
            <Text
              variant='pSm'
              color='muted'
            >
              {item.transactionCount} {item.transactionCount === 1 ? 'transaction' : 'transactions'} ·{' '}
              {formatCurrency(item.total, true)}
            </Text>
          </View>
        )}
        <Pressable
          accessibilityRole='button'
          accessibilityLabel={isRenaming ? 'Save name' : 'Rename'}
          onPress={() => (isRenaming ? saveName() : setIsRenaming(true))}
          disabled={isBusy}
          hitSlop={8}
        >
          {isRenaming ? (
            <Check
              size={20}
              color={theme.legacy.colors.primary}
            />
          ) : (
            <Pencil
              size={18}
              color={theme.legacy.colors.primary}
            />
          )}
        </Pressable>
      </View>

      {item.mergedInto && (
        <Text
          variant='pSm'
          color='muted'
        >
          Merged into {item.name}
        </Text>
      )}

      {suggestion && (
        <View style={styles.suggestion}>
          <Text
            variant='pSm'
            style={styles.suggestionText}
          >
            Same as <Text variant='pSmBold'>{suggestion.name}</Text>?
          </Text>
          <Button
            title='Merge'
            type='outline'
            disabled={isBusy}
            onPress={() => run(() => onMerge(suggestion))}
          />
        </View>
      )}

      <View style={styles.chips}>
        {offered.map((category) => (
          <CategoryChip
            key={category}
            label={category}
            isSelected={item.categoryName === category}
            disabled={isBusy}
            onPress={() => run(() => onCategorize(category))}
          />
        ))}
      </View>
      <Input
        testID='custom-category-input'
        placeholder='Another category'
        value={customCategory}
        onChangeText={setCustomCategory}
        onSubmitEditing={addCustomCategory}
        returnKeyType='done'
      />

      {error && (
        <Text
          variant='pSm'
          color='error'
        >
          {error}
        </Text>
      )}
    </Card>
  )
}
