import { talkBackStops, type TalkBackStop } from '@/test-utils/talkback'
import { composeStories } from '@storybook/react'
import { act, cleanup, render, screen } from '@testing-library/react-native'
import { readdirSync } from 'fs'
import path from 'path'
import type { ComponentType } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'

// Renders every story and checks what TalkBack would read. An icon-only button without a label fails here. How it
// sounds, and whether the order makes sense on a phone, only a person with TalkBack can tell.

/** Stories that Jest cannot draw: the tour's tip lies beside a view that is measured first. Their own specs do it. */
const NOT_DRAWN = [/^organisms\/home-view .* TourAdd/, /^organisms\/message-formats-view .* Tour(Narrow)?$/]

/** The words of a bank message, which the user taps to tag them. One can be a full stop. */
const MESSAGE_WORD = /^tagging-word-\d+$/

const uiRoot = __dirname
const files = (readdirSync(uiRoot, { recursive: true }) as string[])
  .filter((file) => file.endsWith('.stories.tsx'))
  .map((file) => file.split(path.sep).join('/'))
  .sort()

function problemOf({ name, role, states, isPressable, testID }: TalkBackStop): string | undefined {
  if (!name) return 'has no label'
  // "+" and "×" are read as a sign, or not at all.
  if (isPressable && !/[\p{L}\p{N}]/u.test(name) && !MESSAGE_WORD.test(testID ?? ''))
    return 'has only a sign as its label'
  if (isPressable && !role) return 'does something on a tap, and has no role that says so'
  if (['radio', 'checkbox', 'switch'].includes(role ?? '') && !states.some((state) => /^(not )?checked/.test(state))) {
    return `is a ${role} that does not say whether it is on`
  }
}

it('finds the stories', () => {
  expect(files.length).toBeGreaterThan(100)
})

it.each(files)('TalkBack can use %s', async (file) => {
  const stories = composeStories(jest.requireActual(path.join(uiRoot, file))) as Record<string, ComponentType>
  const problems: string[] = []

  for (const [name, Story] of Object.entries(stories)) {
    await render(<Story />, { wrapper: GestureHandlerRootView })
    await act(async () => {})
    const stops = talkBackStops(screen.container)
    for (const stop of stops) {
      const problem = problemOf(stop)
      if (problem) problems.push(`${name}: ${stop.role ?? 'view'} "${stop.name}" (${stop.testID}) ${problem}`)
    }
    const isScreen = /^organisms\/[^/]+-view\//.test(file)
    if (isScreen && !stops.length && !NOT_DRAWN.some((story) => story.test(`${path.dirname(file)} - ${name}`))) {
      problems.push(`${name}: TalkBack finds nothing on it`)
    }
    await cleanup()
  }

  expect(problems).toEqual([])
})
