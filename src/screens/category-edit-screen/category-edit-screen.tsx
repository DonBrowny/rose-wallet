import type { Category } from '@/db/schema'
import {
  useCategoryUsage,
  useCreateStyledCategory,
  useDeleteCategory,
  useGetAllCategories,
  useUpdateCategory,
} from '@/hooks/use-categories'
import { useMerchants } from '@/hooks/use-merchants'
import { CategoryNameTakenError, type CategoryUsage } from '@/services/database/category-edits-repository'
import type { MerchantOverview } from '@/services/database/merchant-overviews-repository'
import { showToast } from '@/ui/molecules/toast/toast-host'
import {
  CategoryEditView,
  type CategoryEdit,
  type EditedCategory,
} from '@/ui/organisms/category-edit-view/category-edit-view'
import { categoryKind } from '@/utils/category/category-kind'
import { nextColorSlot, usedColorSlots } from '@/utils/category/next-color-slot'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useRef, useState } from 'react'

/** The route's id for "+ New". */
export const NEW_CATEGORY_ID = 'new'

/** The category to edit, with its usage; a new one starts with its letter on the next free colour slot. */
export function toEditedCategory(
  categories: Category[],
  usage: CategoryUsage[],
  id: number | null,
  merchants: readonly Pick<MerchantOverview, 'setting'>[] = []
): EditedCategory | undefined {
  if (id === null) {
    const colorSlot = nextColorSlot(usedColorSlots(categories))
    return { name: '', icon: null, colorSlot, kind: 'yours', count: 0, total: 0, onStrip: false }
  }
  const category = categories.find((row) => row.id === id)
  // Other cannot change: it is not offered.
  if (!category || categoryKind(category.name) === 'fixed') return undefined
  const used = usage.find((row) => row.categoryId === id)
  return {
    name: category.name,
    icon: category.icon,
    colorSlot: category.colorSlot,
    kind: categoryKind(category.name),
    count: used?.count ?? 0,
    total: used?.total ?? 0,
    onStrip: category.isFavorite,
    merchantCount: merchants.filter(({ setting }) => typeof setting === 'object' && setting.categoryId === id).length,
  }
}

/** Edit category (73), and New category from "+ New" on 72. */
export function CategoryEditScreen() {
  const router = useRouter()
  const params = useLocalSearchParams<{ id: string }>()
  const id = params.id === NEW_CATEGORY_ID ? null : Number(params.id)
  const all = useGetAllCategories()
  const usage = useCategoryUsage()
  // Only for what the delete dialog says: the form does not wait for them.
  const merchants = useMerchants()
  const create = useCreateStyledCategory()
  const update = useUpdateCategory()
  const remove = useDeleteCategory()
  // Shown while the screen goes back after a delete, when the list no longer has it.
  const [deleted, setDeleted] = useState<EditedCategory>()
  const saving = useRef(false)
  const deleting = useRef(false)
  const isLoaded = all.data !== undefined && usage.data !== undefined
  const edited = isLoaded ? toEditedCategory(all.data ?? [], usage.data ?? [], id, merchants.data) : undefined
  const category = edited ?? deleted

  function failedToast(message: string) {
    showToast({ message, tone: 'warning' })
  }

  function save(edit: CategoryEdit) {
    // Two quick taps come before Save turns off: the second would make the category twice.
    if (saving.current) return
    saving.current = true
    const options = {
      onSettled: () => {
        saving.current = false
      },
      onSuccess: () => router.back(),
      onError: (error: Error) =>
        failedToast(
          error instanceof CategoryNameTakenError
            ? `${error.takenBy} already exists.`
            : 'Couldn’t save the category. Try again.'
        ),
    }
    if (id === null) create.mutate(edit, options)
    else update.mutate({ id, style: edit }, options)
  }

  function deleteCategory() {
    // A second tap on Delete before the dialog closes would fail on a category already gone.
    if (id === null || !edited || remove.isPending || deleting.current) return
    deleting.current = true
    const { name, count } = edited
    remove.mutate(id, {
      onSettled: () => {
        deleting.current = false
      },
      onSuccess: () => {
        setDeleted(edited)
        router.back()
        showToast({ message: count > 0 ? `${name} deleted. Its expenses are in Other.` : `${name} deleted.` })
      },
      onError: () => failedToast('Couldn’t delete the category. Try again.'),
    })
  }

  function retry() {
    if (all.isError) all.refetch()
    if (usage.isError) usage.refetch()
  }

  return (
    <CategoryEditView
      category={category}
      isNew={id === null}
      otherNames={(all.data ?? []).filter((row) => row.id !== id).map((row) => row.name)}
      failed={all.isLoadingError || usage.isLoadingError}
      missing={isLoaded && !category}
      busy={create.isPending || update.isPending || remove.isPending || deleted !== undefined}
      onSave={save}
      onDelete={deleteCategory}
      onBack={() => router.back()}
      onRetry={retry}
    />
  )
}
