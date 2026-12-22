import { Icon } from '@/ui/atoms/icon/icon'
import { Text } from '@/ui/atoms/text/text'
import { COLUMN_ROLE_CHOICES, COLUMN_ROLES, type ColumnRoleChoice } from '@/ui/molecules/column-role-card/column-roles'
import { BottomSheet } from '@/ui/organisms/bottom-sheet/bottom-sheet'
import type { StatementColumnRole } from '@/utils/statement/types'
import { Check } from 'lucide-react-native'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { OPTION_ICON_SIZE, styles } from './column-role-sheet.styles'

export interface ColumnRoleSheetProps {
  visible: boolean
  /** The column the sheet is for. */
  header: string
  samples: string[]
  /** What the column holds now. */
  role: ColumnRoleChoice
  /** The other columns' roles: the column name that has each one. */
  owners: Partial<Record<StatementColumnRole, string>>
  /** Done, with the role chosen. Choosing a role another column has moves it here. */
  onDone: (role: ColumnRoleChoice) => void
  /** A swipe down, a scrim tap or Back: no change. */
  onClose: () => void
  /** The sheet; each option gets `${testID}-${role}`, Done `${testID}-done`. */
  testID?: string
}

/** The line under a role: which column has it now, or what it is. */
function optionDetail(role: ColumnRoleChoice, owners: ColumnRoleSheetProps['owners']): string {
  const owner = role === 'none' ? undefined : owners[role]
  if (owner) return `Now on ${owner} · choosing it moves it here`
  const { description } = COLUMN_ROLES[role]
  if ((role === 'debit' || role === 'credit') && owners.amount) return `${description} · replaces Amount`
  return description
}

/**
 * What a statement column holds (43): the six roles and Not used. Each role belongs to one column; the sheet says
 * which column has it, and choosing it moves it to this one when Done is pressed.
 */
export function ColumnRoleSheet({
  visible,
  header,
  samples,
  role,
  owners,
  onDone,
  onClose,
  testID,
}: ColumnRoleSheetProps) {
  // Null until the user taps an option in this opening of the sheet
  const [picked, setPicked] = useState<ColumnRoleChoice | null>(null)
  const chosen = picked ?? role

  function close(done: boolean) {
    setPicked(null)
    if (done) onDone(chosen)
    else onClose()
  }

  return (
    <BottomSheet
      visible={visible}
      onClose={() => close(false)}
      label='Column role'
      title={`What is in “${header}”?`}
      scrollable
      actions={{
        primary: { label: 'Done', onPress: () => close(true), testID: testID ? `${testID}-done` : undefined },
      }}
      testID={testID}
    >
      <Text
        variant='mono'
        tone='subtle'
        numberOfLines={1}
        style={styles.samples}
      >
        {samples.length > 0 ? samples.join(' · ') : 'No values'}
      </Text>
      <View
        accessibilityRole='radiogroup'
        accessibilityLabel={`Role for ${header}`}
        style={styles.list}
      >
        {COLUMN_ROLE_CHOICES.map((option, index) => {
          const selected = option === chosen
          const info = COLUMN_ROLES[option]
          const detail = optionDetail(option, owners)
          return (
            <Pressable
              key={option}
              testID={testID ? `${testID}-${option}` : undefined}
              accessibilityRole='radio'
              accessibilityState={{ checked: selected }}
              accessibilityLabel={`${info.title}, ${detail}`}
              onPress={() => setPicked(option)}
              style={({ pressed }) => styles.option(index > 0, selected, pressed)}
            >
              <Icon
                icon={info.icon}
                color={option === 'none' ? 'iconSubtle' : 'brandLink'}
                size={OPTION_ICON_SIZE}
              />
              <View style={styles.text}>
                <Text weight='medium'>{info.title}</Text>
                <Text
                  variant='meta'
                  tone='subtle'
                  style={styles.detail}
                >
                  {detail}
                </Text>
              </View>
              {selected ? (
                <Icon
                  icon={Check}
                  color='brand'
                  size={OPTION_ICON_SIZE}
                />
              ) : null}
            </Pressable>
          )
        })}
      </View>
    </BottomSheet>
  )
}
