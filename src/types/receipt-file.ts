/** A photo or a chosen file, as it comes in. Nothing of it was checked yet. */
export interface IncomingFile {
  /** `file://` for a photo, the address of another app (`content://`) for a chosen file. */
  uri: string
  /** What the other app calls it. A photo has none. */
  name?: string
  /** In bytes, as the other app says. It need not be true. */
  size?: number
}

export interface ChosenFiles {
  /** Empty when the user closed the picker. */
  files: IncomingFile[]
  /** How many more were chosen than fit. */
  leftOut: number
}

/** A photo is any image the user took or chose. */
export type ReceiptFileKind = 'photo' | 'pdf'

/** A file that Rose can keep: a plain copy in its own storage (RECEIPT_COPIES_FOLDER). */
export interface CheckedFile {
  /** A `file://` address. */
  uri: string
  /** By its bytes, not by its name. */
  kind: ReceiptFileKind
  /** In bytes, counted. */
  size: number
}

/**
 * NO_CAMERA_APP: no camera app answered. The others say why a file can't be kept:
 * - TOO_LARGE: over the limit.
 * - NOT_IMAGE_OR_PDF: neither of the two.
 * - UNREADABLE: gone, empty, damaged, or an image of a kind this phone can't open.
 * - NO_SPACE: the phone has no room for the copy.
 * - FORBIDDEN_ADDRESS: the address is one that Rose could read without a right from the other app.
 */
export type ReceiptFileErrorCode =
  'NO_CAMERA_APP' | 'TOO_LARGE' | 'NOT_IMAGE_OR_PDF' | 'UNREADABLE' | 'NO_SPACE' | 'FORBIDDEN_ADDRESS'
