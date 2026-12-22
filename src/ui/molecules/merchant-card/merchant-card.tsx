import { Button } from '@/ui/atoms/button/button'
import { Chip } from '@/ui/atoms/chip/chip'
import { Icon } from '@/ui/atoms/icon/icon'
import { IconButton } from '@/ui/atoms/icon-button/icon-button'
import { Surface } from '@/ui/atoms/surface/surface'
import { Text } from '@/ui/atoms/text/text'
import { TextField } from '@/ui/atoms/text-field/text-field'
import type { CategoryLook } from '@/utils/category/category-look'
import { formatCurrency } from '@/utils/formatter/format-currency'
import { Check, GitMerge, Pencil, Search } from 'lucide-react-native'
import { useState } from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { MERGE_ICON_SIZE, styles } from './merchant-card.styles'

export interface MerchantCardCategory {
  name: string
  look: CategoryLook
}

export interface MerchantCardProps {
  /** The merchant's name as the import gave it, or as the user renamed it. */
  name: string
  transactionCount: number
  /** What the import spent there. */
  total: number
  /** The category it has now, by name, or null. */
  categoryName: string | null
  /** The quick categories, in the order shown. */
  categories: MerchantCardCategory[]
  /** A merchant already in Rose it probably is: "Sunrise Dairy". Null when there is none. */
  suggestion: string | null
  /** The merchant it was merged into, once merged. */
  mergedInto: string | null
  onRename: (name: string) => Promise<void>
  onCategorize: (categoryName: string) => Promise<void>
  onMerge: () => Promise<void>
  /** Opens with the name being edited: for the gallery. */
  startRenaming?: boolean
  /** Parts get `${testID}-rename`, `-name-input`, `-save-name`, `-merge`, `-other`, `-category-${name}`. */
  testID?: string
  /** Layout only: margins. */
  style?: StyleProp<ViewStyle>
}

function countLine(count: number, total: number): string {
  return `${count} ${count === 1 ? 'transaction' : 'transactions'} · ${formatCurrency(total, true)}`
}

/**
 * A merchant the import left without a category (37): rename it, give it one of four quick categories or
 * another by name, or merge it into the merchant it probably is.
 */
export function MerchantCard({
  name,
  transactionCount,
  total,
  categoryName,
  categories,
  suggestion,
  mergedInto,
  onRename,
  onCategorize,
  onMerge,
  startRenaming = false,
  testID = 'merchant',
  style,
}: MerchantCardProps) {
  const [renaming, setRenaming] = useState(startRenaming)
  const [draft, setDraft] = useState(name)
  const [other, setOther] = useState('')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  async function run(action: () => Promise<void>): Promise<boolean> {
    setBusy(true)
    setFailed(false)
    try {
      await action()
      return true
    } catch (error) {
      console.warn('Changing the merchant failed', error)
      setFailed(true)
      return false
    } finally {
      setBusy(false)
    }
  }

  async function saveName() {
    const trimmed = draft.trim()
    if (!trimmed || trimmed === name) {
      setDraft(name)
      setRenaming(false)
      return
    }
    if (await run(() => onRename(trimmed))) setRenaming(false)
  }

  async function useOther() {
    const trimmed = other.trim()
    if (!trimmed) return
    if (await run(() => onCategorize(trimmed))) setOther('')
  }

  const known = categories.some((category) => category.name === categoryName)
  const shown = categoryName && !known ? [...categories, { name: categoryName, look: null }] : categories

  return (
    <Surface
      testID={testID}
      style={[styles.card, style]}
    >
      {renaming ? (
        <View>
          <View style={styles.renameRow}>
            <TextField
              testID={`${testID}-name-input`}
              accessibilityLabel='Merchant name'
              value={draft}
              onChangeText={setDraft}
              onSubmitEditing={saveName}
              autoFocus={!startRenaming}
              returnKeyType='done'
              testOnly_focused={startRenaming}
              style={styles.nameField}
            />
            <IconButton
              testID={`${testID}-save-name`}
              icon={Check}
              accessibilityLabel='Save name'
              selected
              disabled={busy}
              onPress={saveName}
            />
          </View>
          <Text
            variant='meta'
            tone='subtle'
            style={styles.countBelow}
          >
            {countLine(transactionCount, total)}
          </Text>
        </View>
      ) : (
        <View style={styles.header}>
          <View style={styles.title}>
            <Text
              variant='title'
              weight='semibold'
              numberOfLines={2}
            >
              {name}
            </Text>
            <Text
              variant='meta'
              tone='subtle'
              style={styles.count}
            >
              {mergedInto ? `Merged into ${mergedInto} · ` : ''}
              {countLine(transactionCount, total)}
            </Text>
          </View>
          <IconButton
            testID={`${testID}-rename`}
            icon={Pencil}
            color='brandLink'
            iconSize={17}
            accessibilityLabel={`Rename ${name}`}
            disabled={busy || mergedInto !== null}
            onPress={() => {
              setDraft(name)
              setRenaming(true)
            }}
            style={styles.renameButton}
          />
        </View>
      )}

      {suggestion && !mergedInto ? (
        <View style={styles.suggestion}>
          <Icon
            icon={GitMerge}
            color='brandOnSelected'
            size={MERGE_ICON_SIZE}
          />
          <Text
            variant='caption'
            style={styles.suggestionText}
          >
            Same as{' '}
            <Text
              variant='caption'
              weight='semibold'
              style={styles.suggestionText}
            >
              {suggestion}
            </Text>
            ?
          </Text>
          <Button
            testID={`${testID}-merge`}
            label='Merge'
            kind='secondary'
            size='sm'
            disabled={busy}
            accessibilityLabel={`Merge into ${suggestion}`}
            onPress={() => run(onMerge)}
          />
        </View>
      ) : null}

      <View
        accessibilityRole='radiogroup'
        accessibilityLabel='Category'
        style={styles.chips}
      >
        {shown.map(({ name: category, look }) => (
          <Chip
            key={category}
            testID={`${testID}-category-${category}`}
            label={category}
            icon={look && look.kind !== 'letter' ? look.icon : undefined}
            letter={look?.kind === 'letter' ? look : undefined}
            selected={category === categoryName}
            disabled={busy}
            onPress={() => {
              if (category !== categoryName) run(() => onCategorize(category))
            }}
          />
        ))}
      </View>

      <TextField
        testID={`${testID}-other`}
        accessibilityLabel='Another category'
        placeholder='Another category'
        leadingIcon={Search}
        value={other}
        onChangeText={setOther}
        onSubmitEditing={useOther}
        returnKeyType='done'
        disabled={busy}
        hint={other.trim() ? `Press done to file it under “${other.trim()}”.` : undefined}
      />

      {failed ? (
        <Text
          variant='meta'
          tone='danger'
          accessibilityLiveRegion='polite'
        >
          That didn’t work. Try again.
        </Text>
      ) : null}
    </Surface>
  )
}
