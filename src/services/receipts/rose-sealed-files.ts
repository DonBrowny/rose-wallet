import { requireOptionalNativeModule } from 'expo'

/** modules/rose-sealed-files. A path is a path or a `file://` address. */
export interface RoseSealedFiles {
  sealFile: (from: string, to: string, key: Uint8Array) => Promise<void>
  sealBytes: (bytes: Uint8Array, to: string, key: Uint8Array) => Promise<void>
  openToFile: (from: string, to: string, key: Uint8Array) => Promise<void>
  /** In base64. */
  openInMemory: (from: string, key: Uint8Array) => Promise<string>
  /** Those of the paths where nothing is. */
  missing: (paths: string[]) => Promise<string[]>
}

/** Android only, and only in a build made since #254. */
export function nativeSealedFiles(): RoseSealedFiles | null {
  return requireOptionalNativeModule<RoseSealedFiles>('RoseSealedFiles')
}
