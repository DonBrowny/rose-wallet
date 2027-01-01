import type { SharePlace } from '@/types/share-place'

/** The label above the sheet's title, of one of several images: "Screenshot 2 of 4". None for one shared alone. */
export function sharePlaceLabel(place: SharePlace | undefined): string | undefined {
  if (!place || place.count < 2) return undefined
  return `Screenshot ${place.position} of ${place.count}`
}

/** On the first sheet only, when Rose left some out: "Only the first 10 of 14 are read." */
export function leftOutNote(place: SharePlace | undefined): string | undefined {
  if (!place || place.position !== 1 || place.shared <= place.count) return undefined
  return `Only the first ${place.count} of ${place.shared} are read.`
}
