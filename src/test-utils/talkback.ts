import type { TestInstance } from 'test-renderer'

/** One thing TalkBack stops on, as it reads it. */
export interface TalkBackStop {
  /**
   * The label, or else the text inside. Empty when there is neither: TalkBack then says "unlabelled". A field needs a
   * label: its placeholder is gone once something is typed.
   */
  name: string
  role?: string
  /** "selected", "disabled", "expanded"…, and the value of a slider or a field. */
  states: string[]
  hint?: string
  /** It does something on a double tap. */
  isPressable: boolean
  testID?: string
}

const isHidden = ({ props }: TestInstance): boolean =>
  props.importantForAccessibility === 'no-hide-descendants' || props['aria-hidden'] === true

// A Pressable's handler reaches the view as onClick, also when it does nothing now: then it is disabled, or not
// focusable (the amount of New expense, while the keypad is there).
const isPressable = ({ props }: TestInstance): boolean =>
  (typeof props.onClick === 'function' || typeof props.onPress === 'function') &&
  props.focusable !== false &&
  props.accessibilityState?.disabled !== true

const labelOf = ({ props }: TestInstance): string | undefined => props.accessibilityLabel ?? props['aria-label']

/** What a view with no label of its own is read as: the text and labels inside it that are no stops themselves. */
function textInside(node: TestInstance): string {
  const parts = node.children.map((child) => {
    if (typeof child === 'string') return child
    if (isHidden(child) || (child.type !== 'Text' && isStop(child))) return ''
    return labelOf(child) ?? textInside(child)
  })
  // The strings of one Text run on; views beside each other are read with a pause.
  return node.type === 'Text' ? parts.join('') : parts.filter((text) => text.trim()).join(', ')
}

function isStop(node: TestInstance): boolean {
  // Hidden itself, and not what is in it: a field's label, which the field reads out.
  if (node.props.importantForAccessibility === 'no') return false
  if (node.type === 'TextInput') return true
  if (node.type === 'Text') return node.props.accessible !== false && textInside(node).trim() !== ''
  return node.props.accessible === true
}

function statesOf({ type, props }: TestInstance): string[] {
  const states = Object.entries({ ...props.accessibilityState })
    .filter(([, value]) => value !== undefined && value !== false)
    .map(([name, value]) => (value === true ? name : `${name}: ${value}`))
  if (props.accessibilityState?.checked === false) states.push('not checked')
  if (props.accessibilityState?.expanded === false) states.push('collapsed')
  const { text, now } = props.accessibilityValue ?? {}
  if (text ?? now) states.push(String(text ?? now))
  if (type === 'TextInput' && props.value) states.push(props.value)
  return states
}

/**
 * What TalkBack stops on under `root`, in the order of the views: what is hidden from it is left out. A text inside
 * something that is a stop itself belongs to that; a button inside one is a stop of its own.
 *
 * It reads the props, so it does not know what Android makes of the layout: a phone also looks at where things lie.
 */
export function talkBackStops(root: TestInstance): TalkBackStop[] {
  const stops: TalkBackStop[] = []

  function visit(node: TestInstance, isInStop: boolean) {
    if (isHidden(node)) return
    const isOwnStop = isStop(node) && !(node.type === 'Text' && isInStop && !isPressable(node))
    if (isOwnStop) {
      stops.push({
        name: (labelOf(node) ?? textInside(node)).trim(),
        role: node.type === 'TextInput' ? 'edit box' : (node.props.accessibilityRole ?? node.props.role),
        states: statesOf(node),
        hint: node.props.accessibilityHint,
        isPressable: isPressable(node),
        testID: node.props.testID,
      })
    }
    for (const child of node.children) if (typeof child !== 'string') visit(child, isInStop || isOwnStop)
  }

  visit(root, false)
  return stops
}
