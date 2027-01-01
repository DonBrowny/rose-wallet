// For a spec of code that keeps receipts: jest.mock('@/services/receipts/rose-sealed-files') uses this file. It seals and
// opens files as the phone does, in the phone of src/test-utils/phone-files.ts.
import { sealedFilesOnThisComputer } from '@/test-utils/sealed-files'

export const nativeSealedFiles = jest.fn(() => sealedFilesOnThisComputer)
