import type { Category } from '@/db/schema'
import { useCategoryUsage, useGetAllCategories } from '@/hooks/use-categories'
import { useRefetchOnFocus } from '@/hooks/use-refetch-on-focus'
import type { CategoryUsage } from '@/services/database/category-edits-repository'
import {
  CategoriesManageView,
  type ManagedCategory,
} from '@/ui/organisms/categories-manage-view/categories-manage-view'
import { categoryKind } from '@/utils/category/category-kind'
import { categoryLook } from '@/utils/category/category-look'
import { useRouter } from 'expo-router'

/** Each category with its kind, its look and its number of expenses, in the order they were made. */
export function toManagedCategories(categories: Category[], usage: CategoryUsage[]): ManagedCategory[] {
  const counts = new Map(usage.map((row) => [row.categoryId, row.count]))
  return categories.map((category) => ({
    id: category.id,
    name: category.name,
    look: categoryLook(category),
    kind: categoryKind(category.name),
    count: counts.get(category.id) ?? 0,
    onStrip: category.isFavorite,
  }))
}

/** Settings › Categories (72). */
export function CategoriesManageScreen() {
  const router = useRouter()
  const all = useGetAllCategories()
  const usage = useCategoryUsage()
  // Expenses added or moved elsewhere change the counts.
  useRefetchOnFocus(usage.refetch)

  function retry() {
    if (all.isError) all.refetch()
    if (usage.isError) usage.refetch()
  }

  return (
    <CategoriesManageView
      categories={all.data && usage.data ? toManagedCategories(all.data, usage.data) : undefined}
      failed={all.isLoadingError || usage.isLoadingError}
      onBack={() => router.back()}
      onNew={() => router.push('/(shared)/settings/category/new')}
      onHomeStrip={() => router.push('/(shared)/home-strip')}
      onEdit={(id) => router.push({ pathname: '/(shared)/settings/category/[id]', params: { id: String(id) } })}
      onRetry={retry}
    />
  )
}
