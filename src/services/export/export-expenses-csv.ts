import type { AppDb } from '@/services/database/app-db'
import { fetchExportRows } from '@/services/database/export-repository'
import { expensesCsv, exportFileName } from '@/utils/export/expenses-csv'
import { Directory, File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'

export const CSV_MIME_TYPE = 'text/csv'

/** In the app's cache, which only the share sheet's FileProvider opens to another app. */
export function exportDirectory(): Directory {
  return new Directory(Paths.cache, 'exports')
}

/** Deletes the exported files left in the cache: Reset leaves no copy of the data behind. */
export function removeExports(): void {
  const directory = exportDirectory()
  if (directory.exists) directory.delete()
}

/**
 * Writes every counted transaction to a CSV file and opens the Android share sheet, so the user picks where it
 * goes (Drive, Files, mail). Earlier exports are removed first, so no old copy stays on the phone. Resolves with
 * the number of rows once the share sheet closes (Android doesn't say whether a target was picked); 0, with no file
 * and no share sheet, when there is nothing to export.
 */
export async function exportExpensesCsv(db: AppDb, now: Date): Promise<number> {
  const rows = await fetchExportRows(db)
  removeExports()
  if (rows.length === 0) return 0

  const directory = exportDirectory()
  // Not create({ overwrite: true }): on Android it throws when the folder is there.
  directory.create({ intermediates: true })
  const file = new File(directory, exportFileName(now))
  file.create()
  file.write(expensesCsv(rows))
  await Sharing.shareAsync(file.uri, {
    mimeType: CSV_MIME_TYPE,
    UTI: 'public.comma-separated-values-text',
    dialogTitle: 'Export as CSV',
  })
  return rows.length
}
