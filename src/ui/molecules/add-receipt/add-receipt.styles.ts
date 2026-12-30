import { CARD_THUMB_RATIO, SQUARE_THUMB, type ReceiptThumbSize } from '@/ui/atoms/receipt-thumb/receipt-thumb.styles'
import { StyleSheet } from 'react-native-unistyles'

export type AddReceiptTileSize = Exclude<ReceiptThumbSize, 'strip'>

export const ROW_ICON_SIZE = 16
export const TILE_ICON_SIZE = 18
export const ADD_ROW_MIN_HEIGHT = 48

// From screens 86, 88 and 97: a dashed lineStrong edge and no fill, as every place where something can be added.
export const styles = StyleSheet.create((theme) => ({
  row: (pressed: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: ADD_ROW_MIN_HEIGHT,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: theme.colors.lineStrong,
    borderRadius: theme.radius.md,
    backgroundColor: pressed ? theme.colors.statePressedBg : undefined,
  }),
  rowText: {
    flex: 1,
  },
  tile: (size: AddReceiptTileSize, pressed: boolean) => ({
    ...(size === 'card' ? { width: '100%', aspectRatio: CARD_THUMB_RATIO } : SQUARE_THUMB),
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.xxs,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: theme.colors.lineStrong,
    borderRadius: theme.radius.sm,
    backgroundColor: pressed ? theme.colors.statePressedBg : undefined,
  }),
}))
