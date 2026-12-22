import { Category } from '@/db/schema'
import {
  createCategory,
  getAllCategories,
  getFavoriteCategories,
  saveOnboardingCategories,
  setHomeStripCategories,
} from '@/services/database/categories-repository'
import {
  createStyledCategory,
  deleteCategory,
  getCategoryUsage,
  updateCategory,
  type CategoryStyle,
  type CategoryUsage,
} from '@/services/database/category-edits-repository'
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { invalidateExpenseQueries } from './invalidate-expense-queries'
import { MERCHANT_CATEGORIES_QUERY_KEY } from './use-merchant-categories'

export const FAVORITE_CATEGORIES_QUERY_KEY = ['favorite-categories'] as const
export const ALL_CATEGORIES_QUERY_KEY = ['all-categories'] as const
export const CATEGORY_USAGE_QUERY_KEY = ['category-usage'] as const

/** Every category, in the order they were made. */
export function useGetAllCategories() {
  return useQuery<Category[]>({
    queryKey: ALL_CATEGORIES_QUERY_KEY,
    queryFn: getAllCategories,
  })
}

export function useGetFavoriteCategories() {
  return useQuery<Category[]>({
    queryKey: FAVORITE_CATEGORIES_QUERY_KEY,
    queryFn: getFavoriteCategories,
  })
}

/** Saves the four categories of the Home strip (57), by id. */
export function useSetHomeStripCategories() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: setHomeStripCategories,
    onSuccess: (data) => {
      queryClient.setQueryData(FAVORITE_CATEGORIES_QUERY_KEY, data)
      queryClient.invalidateQueries({ queryKey: ALL_CATEGORIES_QUERY_KEY })
    },
  })
}

/** Saves onboarding's choice: the offered categories that are new, and the chosen ones on the Home strip. */
export function useSaveOnboardingCategories() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ offered, chosen }: { offered: string[]; chosen: string[] }) =>
      saveOnboardingCategories(offered, chosen),
    onSuccess: (data) => {
      queryClient.setQueryData(FAVORITE_CATEGORIES_QUERY_KEY, data)
      queryClient.invalidateQueries({ queryKey: ALL_CATEGORIES_QUERY_KEY })
    },
  })
}

/**
 * Makes a category from a picker (#122), or gives back the one with that name in other capitals. The list of every
 * category has it before the promise resolves, so the picker can choose it at once.
 */
export function useCreateCategory() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (name: string) => createCategory(name),
    onSuccess: (category) => {
      queryClient.setQueryData<Category[]>(ALL_CATEGORIES_QUERY_KEY, (current) =>
        !current || current.some(({ id }) => id === category.id) ? current : [...current, category]
      )
      queryClient.invalidateQueries({ queryKey: ALL_CATEGORIES_QUERY_KEY })
    },
  })
}

/**
 * Refetch everything that shows a category, after one is renamed, restyled or deleted: the pickers, the Home strip,
 * and every expense list and total, which carry their category's name and look.
 */
export function invalidateCategoryQueries(queryClient: QueryClient): void {
  queryClient.invalidateQueries({ queryKey: ALL_CATEGORIES_QUERY_KEY })
  queryClient.invalidateQueries({ queryKey: FAVORITE_CATEGORIES_QUERY_KEY })
  queryClient.invalidateQueries({ queryKey: CATEGORY_USAGE_QUERY_KEY })
  queryClient.invalidateQueries({ queryKey: MERCHANT_CATEGORIES_QUERY_KEY })
  invalidateExpenseQueries(queryClient)
}

/** How many expenses each category has, and their total, all time (72, 73). */
export function useCategoryUsage() {
  return useQuery<CategoryUsage[]>({
    queryKey: CATEGORY_USAGE_QUERY_KEY,
    queryFn: getCategoryUsage,
  })
}

/** Makes a category from Edit category (73), with the look chosen there. */
export function useCreateStyledCategory() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createStyledCategory,
    onSuccess: () => invalidateCategoryQueries(queryClient),
  })
}

/** Renames and restyles a category (73). Home, the lists and the pickers show it at once. */
export function useUpdateCategory() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, style }: { id: number; style: CategoryStyle }) => updateCategory(id, style),
    onSuccess: () => invalidateCategoryQueries(queryClient),
  })
}

/** Deletes a category of the user's own (73): its expenses move to Other. */
export function useDeleteCategory() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: deleteCategory,
    onSuccess: () => invalidateCategoryQueries(queryClient),
  })
}
