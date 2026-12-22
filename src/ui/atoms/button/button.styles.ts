import type { AppTheme } from '@/theme/light'
import type { TypeToken } from '@/theme/scales'
import type { ColorToken } from '@/ui/atoms/icon/icon.styles'
import { StyleSheet } from 'react-native-unistyles'

/**
 * - `primary`: the filled action of a screen. One per screen.
 * - `secondary`: an outlined action beside the primary (Cancel).
 * - `ghost`: a quiet action in `brandLink`, with no edge.
 * - `featured`: the one highlighted action of a flow (Set a budget).
 * - `warning`: a tinted status action (Slow down).
 * - `danger`: an outlined action that removes something (Delete on a template card).
 * - `destructive`: a solid `actionDangerBg` fill. Only for the confirm action of a destructive dialog.
 */
export type ButtonKind = 'primary' | 'secondary' | 'ghost' | 'featured' | 'warning' | 'danger' | 'destructive'

/** md is 48 high; sm is 40 high (Undo import, Edit and Delete on a card, the tour card). */
export type ButtonSize = 'md' | 'sm'

export const BUTTON_HEIGHT: Record<ButtonSize, number> = { md: 48, sm: 40 }

// The smallest touch target, in dp. A shorter button takes touches this far around it.
export const MIN_TOUCH_TARGET = 44

// The screens draw a button's icon at 16 and 7 apart from its label.
export const BUTTON_ICON_SIZE = 16
const ICON_GAP = 7
// An icon-only button (onboarding's Back) is padded 18 at the sides.
const ICON_ONLY_PADDING = 18

// The boards draw pressed fills for primary, secondary and ghost only. The other kinds have no
// pressed token, so they dim when pressed.
export const PRESSED_OPACITY = 0.85

/** The screens draw md labels at 14 px (body) and sm labels at 13 px (caption). */
export function labelVariant(size: ButtonSize): TypeToken {
  return size === 'sm' ? 'caption' : 'body'
}

/** Room around a button shorter than the smallest touch target, so it still takes a 44 dp touch. */
export function buttonHitSlop(size: ButtonSize): { top: number; bottom: number } | undefined {
  const extra = (MIN_TOUCH_TARGET - BUTTON_HEIGHT[size]) / 2
  return extra > 0 ? { top: extra, bottom: extra } : undefined
}

/** The colour of the label and the icon. */
export function buttonContentColor(kind: ButtonKind, pressed: boolean, disabled: boolean): ColorToken {
  if (disabled) return 'actionDisabledFg'
  if (kind === 'ghost' && pressed) return 'brandOnSelected'

  const colors: Record<ButtonKind, ColorToken> = {
    primary: 'actionPrimaryFg',
    secondary: 'actionSecondaryFg',
    ghost: 'brandLink',
    featured: 'actionFeaturedFg',
    warning: 'warningText',
    danger: 'dangerText',
    destructive: 'actionDangerFg',
  }
  return colors[kind]
}

// Fill and edge of each kind, at rest and pressed.
function look(theme: AppTheme, kind: ButtonKind, pressed: boolean) {
  switch (kind) {
    case 'primary':
      return pressed
        ? {
            backgroundColor: theme.colors.actionPrimaryPressed,
            borderColor: theme.colors.actionPrimaryPressed,
            ...theme.elevation.pressed,
          }
        : { backgroundColor: theme.colors.actionPrimaryBg, borderColor: theme.colors.actionPrimaryBg }
    case 'secondary':
      return {
        backgroundColor: pressed ? theme.colors.actionSecondaryPressed : theme.colors.actionSecondaryBg,
        borderColor: theme.colors.actionSecondaryBorder,
      }
    case 'ghost':
      // No fill and no edge at rest. Pressed, it fills like a selected chip.
      return pressed ? { backgroundColor: theme.colors.surfaceSelected } : {}
    case 'featured':
      return { backgroundColor: theme.colors.actionFeaturedBg, borderColor: theme.colors.actionFeaturedBg }
    case 'warning':
      return { backgroundColor: theme.colors.warningFill, borderColor: theme.colors.warningEdge }
    case 'danger':
      // The screens draw it on the secondary fill with a danger edge; pressed, it takes the danger tint.
      return {
        backgroundColor: pressed ? theme.colors.dangerFill : theme.colors.actionSecondaryBg,
        borderColor: theme.colors.dangerEdge,
      }
    case 'destructive':
      return { backgroundColor: theme.colors.actionDangerBg, borderColor: theme.colors.actionDangerBg }
  }
}

// Disabled filled kinds take the disabled fill; outlined kinds keep only a quiet edge.
function disabledLook(theme: AppTheme, kind: ButtonKind) {
  if (kind === 'ghost') return {}
  if (kind === 'secondary' || kind === 'danger') return { borderColor: theme.colors.lineDefault }
  return { backgroundColor: theme.colors.actionDisabledBg, borderColor: theme.colors.actionDisabledBg }
}

const dimsWhenPressed: ButtonKind[] = ['featured', 'warning', 'destructive']

export const styles = StyleSheet.create((theme) => ({
  container: (
    kind: ButtonKind,
    size: ButtonSize,
    pressed: boolean,
    disabled: boolean,
    fullWidth: boolean,
    iconOnly: boolean
  ) => ({
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: ICON_GAP,
    height: BUTTON_HEIGHT[size],
    paddingHorizontal: iconOnly ? ICON_ONLY_PADDING : theme.spacing.md,
    borderRadius: theme.radius.button,
    borderWidth: kind === 'ghost' ? 0 : 1,
    alignSelf: fullWidth ? 'stretch' : 'flex-start',
    ...(disabled ? disabledLook(theme, kind) : look(theme, kind, pressed)),
    opacity: !disabled && pressed && dimsWhenPressed.includes(kind) ? PRESSED_OPACITY : 1,
  }),
  // Only the colour: Text sets the font.
  label: (color: ColorToken) => ({
    color: theme.colors[color],
  }),
}))
