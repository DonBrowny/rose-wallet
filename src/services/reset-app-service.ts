import { resetDatabase } from '@/services/database/db'
import { removeExports } from '@/services/export/export-expenses-csv'
import { removeAllScreenshots } from '@/services/screenshots/screenshot-folders'
import { storage } from '@/utils/mmkv/storage'
import { Appearance } from 'react-native'

export function resetApp(): void {
  // Files first: if one can't be deleted, no expense and no setting is gone yet, and Settings says the reset failed.
  removeExports()
  removeAllScreenshots()
  resetDatabase()
  storage.clearAll()
  // No theme is chosen any more, so the app follows the phone when it starts again. That is in the same process, where
  // Android would still give the mode the chosen theme forced as the phone's.
  Appearance.setColorScheme('unspecified')
}
