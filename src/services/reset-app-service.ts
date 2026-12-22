import { resetDatabase } from '@/services/database/db'
import { removeExports } from '@/services/export/export-expenses-csv'
import { storage } from '@/utils/mmkv/storage'

export function resetApp(): void {
  resetDatabase()
  storage.clearAll()
  removeExports()
}
