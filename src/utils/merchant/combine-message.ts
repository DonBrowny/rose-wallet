import type { MerchantCategorySetting } from '@/utils/expense/sure-category'
import { merchantLookupKey } from './merchant-lookup-key'

interface CombinedMerchant {
  name: string
  setting: MerchantCategorySetting
}

export interface CombineInput {
  /** The merchant that stays, with the name it will have. */
  kept: CombinedMerchant
  /** The one that goes, and its number of expenses. */
  removed: CombinedMerchant & { count: number }
  categoryName: (id: number) => string
  /** The user got here by giving the kept merchant a name the other has. */
  isRename?: boolean
}

function sameSetting(a: MerchantCategorySetting, b: MerchantCategorySetting): boolean {
  return typeof a === 'object' && typeof b === 'object' ? a.categoryId === b.categoryId : a === b
}

/** What Combine asks before it does it: which merchant stays, what moves, and where new spends go (mergeMerchants). */
export function combineQuestion({ kept, removed, categoryName, isRename = false }: CombineInput): {
  title: string
  message: string
} {
  const sentences: string[] = []
  if (isRename) {
    sentences.push(
      merchantLookupKey(removed.name) === merchantLookupKey(kept.name)
        ? `Another merchant is already named ${removed.name}.`
        : `${kept.name} is already another name of ${removed.name}.`
    )
  }

  const to = isRename ? 'here' : `to ${kept.name}`
  sentences.push(
    removed.count === 0
      ? 'It has no expenses to move.'
      : removed.count === 1
        ? `Its 1 expense moves ${to} and keeps its category.`
        : `Its ${removed.count.toLocaleString('en-IN')} expenses move ${to} and keep their categories.`
  )

  const isTakenOver = kept.setting === 'automatic' && removed.setting !== 'automatic'
  const setting = isTakenOver ? removed.setting : kept.setting
  const filed =
    setting === 'automatic'
      ? ''
      : setting === 'always-ask'
        ? ', and Rose always asks about them'
        : `, under ${categoryName(setting.categoryId)}`
  sentences.push(`New spends from both go to ${kept.name}${filed}${isTakenOver ? ', as you set for it' : ''}.`)

  if (removed.setting !== 'automatic' && !isTakenOver && !sameSetting(kept.setting, removed.setting)) {
    const dropped = removed.setting === 'always-ask' ? 'Always ask' : categoryName(removed.setting.categoryId)
    sentences.push(`Its own setting, ${dropped}, is dropped.`)
  }
  sentences.push('This can’t be undone.')

  return {
    title: isRename ? `Combine with ${removed.name}?` : `Combine ${removed.name} into ${kept.name}?`,
    message: sentences.join(' '),
  }
}
