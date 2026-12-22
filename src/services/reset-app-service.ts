import { resetDatabase } from '@/services/database/db'
import { removeExports } from '@/services/export/export-expenses-csv'
import { storage } from '@/utils/mmkv/storage'

export function resetApp(): void {
  // First: if it fails, nothing is gone yet, and Settings says the reset failed.
  removeExports()
  resetDatabase()
  storage.clearAll()
}
