import { Category } from '@/db/schema'
import {
  createCategory,
  getAllCategories,
  getFavoriteCategories,
  saveOnboardingCategories,
  setHomeStripCategories,
} from '@/services/database/categories-repository'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

export const FAVORITE_CATEGORIES_QUERY_KEY = ['favorite-categories'] as const
export const ALL_CATEGORIES_QUERY_KEY = ['all-categories'] as const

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
