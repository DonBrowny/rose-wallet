import { StyleSheet, type TextStyle } from 'react-native'
import type { TestInstance } from 'test-renderer'
import { contrastRatio, layOver, parseColor, type Rgba } from './contrast'

/** A string as it is drawn: its colour and the colour behind it, with every opacity above it worked in. */
export interface DrawnText {
  text: string
  /** NO_COLOR when nothing gives it one: Android then draws it in a colour that does not follow the theme. */
  color: string
  /** 0 for a string with no colour. */
  ratio: number
  /** In a disabled control, which WCAG and the design leave out of the 4.5:1 rule. */
  disabled: boolean
}

const NO_COLOR = 'no colour'

interface Context {
  ground: Rgba
  /** What the opacities above do to a colour drawn here. */
  fade: (color: Rgba) => Rgba
  disabled: boolean
  /** The colour of the Text around a nested one. */
  textColor?: string
}

const ownText = (node: TestInstance) => node.children.filter((child) => typeof child === 'string').join('')

// The cards behind the top one of the SMS review: they fade into the ground on purpose, and nobody reads them yet.
const FADED = /^review-behind-/

/**
 * Every string drawn under `root`, on the `ground` of the screen. The colour behind a string is that of the nearest
 * views around it: something laid over it from beside (a scrim) does not count. A sheet's background is a view
 * beside its content, found by its testID.
 */
export function drawnTexts(root: TestInstance, ground: string): DrawnText[] {
  const found: DrawnText[] = []

  function add(text: string, color: string | undefined, { ground, fade, disabled }: Context) {
    if (!color) {
      found.push({ text, color: NO_COLOR, ratio: 0, disabled })
      return
    }
    const ratio = contrastRatio(fade(layOver(parseColor(color), ground)), fade(ground))
    found.push({ text, color, ratio, disabled })
  }

  function visit(node: TestInstance, around: Context) {
    const { props } = node
    const style = (StyleSheet.flatten(props.style) ?? {}) as TextStyle
    const opacity = typeof style.opacity === 'number' ? style.opacity : 1
    // Drawn only to be measured (the gauge's labels, until they are known to fit), or faded.
    if (opacity === 0 || FADED.test(props.testID)) return
    const here: Context = {
      ground: around.ground,
      fade: opacity < 1 ? (color) => around.fade(layOver(color, around.ground, opacity)) : around.fade,
      disabled: around.disabled || props.accessibilityState?.disabled === true || props.editable === false,
      textColor: typeof style.color === 'string' ? style.color : around.textColor,
    }
    if (typeof style.backgroundColor === 'string') {
      here.ground = layOver(parseColor(style.backgroundColor), around.ground)
    }

    const text = node.type === 'Text' ? ownText(node) : ''
    if (text.trim()) add(text, here.textColor, here)
    if (node.type === 'TextInput') {
      if (props.value) add(props.value, here.textColor, here)
      else if (props.placeholder) add(props.placeholder, props.placeholderTextColor, here)
    }

    let inside = here
    for (const child of node.children) {
      if (typeof child === 'string') continue
      visit(child, inside)
      if (String(child.props.testID).endsWith('-background')) {
        const { backgroundColor } = StyleSheet.flatten(child.props.style) as TextStyle
        inside = { ...inside, ground: parseColor(backgroundColor as string) }
      }
    }
  }

  visit(root, { ground: parseColor(ground), fade: (color) => color, disabled: false })
  return found
}
