import { getEntryCategories } from '@/services/database/categories-repository'
import type { PickerCategory } from '@/ui/organisms/recategorise-sheet/recategorise-sheet'
import { useQuery } from '@tanstack/react-query'
import { toPickerCategory } from './use-picker-categories'

/** The categories New expense offers (getEntryCategories); none while they load. */
export function useEntryCategories(): PickerCategory[] {
  const { data = [] } = useQuery({
    queryKey: ['entry-categories'],
    queryFn: getEntryCategories,
    // Read again each time the screen opens, never from the cache: the chips do not move under the user's finger.
    gcTime: 0,
  })
  return data.map(toPickerCategory)
}
