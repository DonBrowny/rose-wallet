import { screen } from '@testing-library/react-native'
import type { LucideIcon } from 'lucide-react-native'
import { act, createElement } from 'react'
import { createRoot, type TestInstance } from 'test-renderer'

// Testing Library 14 renders host elements only (View, Text, Modal, RNSVGPath…): a composite component
// such as Modal's wrapper or a Lucide icon is not in the tree, and the UNSAFE_*ByType queries are gone.
// These find host elements by their type, and Lucide icons by their drawing. Like the old queries, they
// search the whole screen, hidden elements included. Specs only: never import this from app code.

function exactlyOne<T>(found: T[], what: string): T {
  if (found.length !== 1) throw new Error(`Found ${found.length} ${what}, expected 1`)
  return found[0]
}

function noneOrOne<T>(found: T[], what: string): T | null {
  if (found.length > 1) throw new Error(`Found ${found.length} ${what}, expected 1 or none`)
  return found[0] ?? null
}

/** The host elements of a type, such as 'Modal' or 'TextInput', under `root` (by default the screen). */
export function queryAllByHostType(type: string, root: TestInstance = screen.container): TestInstance[] {
  return root.queryAll((node) => node.type === type)
}

export function getByHostType(type: string, root?: TestInstance): TestInstance {
  return exactlyOne(queryAllByHostType(type, root), `${type} elements`)
}

export function getAllByHostType(type: string, root?: TestInstance): TestInstance[] {
  const found = queryAllByHostType(type, root)
  if (found.length === 0) throw new Error(`Found no ${type} elements`)
  return found
}

// The props that place a shape. Colours and line widths are left out: they change with the icon's props.
const SHAPE_PROPS = ['d', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'width', 'height', 'points']

/** An Svg's drawing: the type and place of each shape in it. */
function drawingOf(svg: TestInstance): string {
  const shapes = svg
    .queryAll(() => true)
    .map((shape) => [
      shape.type,
      ...SHAPE_PROPS.filter((name) => shape.props[name] != null).map((name) => [name, shape.props[name]]),
    ])
  return JSON.stringify([svg.type, shapes])
}

interface IconDrawing {
  type: string
  drawing: string
}

const iconDrawings = new Map<LucideIcon, IconDrawing>()

/** The drawing a Lucide icon makes, from a render of the icon alone. */
function iconDrawing(icon: LucideIcon): IconDrawing {
  const known = iconDrawings.get(icon)
  if (known != null) return known
  const root = createRoot()
  act(() => root.render(createElement(icon)))
  const svg = root.container.children[0]
  if (svg == null || typeof svg === 'string') throw new Error(`${icon.displayName} drew no Svg`)
  const drawn = { type: svg.type, drawing: drawingOf(svg) }
  act(() => root.unmount())
  iconDrawings.set(icon, drawn)
  return drawn
}

/**
 * The Svg host elements under `root` (by default the screen) that draw this Lucide icon. An icon's colour
 * is the Svg's `stroke` prop and its size the Svg's `width` and `height`.
 */
export function queryAllIcons(icon: LucideIcon, root: TestInstance = screen.container): TestInstance[] {
  const { type, drawing } = iconDrawing(icon)
  return root.queryAll((node) => node.type === type && drawingOf(node) === drawing)
}

export function getIcon(icon: LucideIcon, root?: TestInstance): TestInstance {
  return exactlyOne(queryAllIcons(icon, root), `${icon.displayName} icons`)
}

export function queryIcon(icon: LucideIcon, root?: TestInstance): TestInstance | null {
  return noneOrOne(queryAllIcons(icon, root), `${icon.displayName} icons`)
}
