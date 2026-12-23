// A screen flow with a `# keyboard: free` line must end with a keyboard app that holds no text field (#191). Maestro
// cannot see that. No device access here: the runner passes its shell in.

import type { Shell } from '../device-data/device-settings'
import { flowChangesSeed, headerOf } from './maestro-cli'

const APP_ID = 'com.rosewallet.app'

/** Whether the runner reads the keyboard app's session once the flow has passed. */
export function flowKeyboardFree(content: string): boolean {
  return /^#\s*keyboard:\s*free\s*$/m.test(headerOf(content))
}

/** Why a flow's `# keyboard:` line cannot work, or undefined. It is about where one flow ends, so that flow runs alone. */
export function keyboardLineProblem(name: string, content: string): string | undefined {
  if (!/^#\s*keyboard:/m.test(headerOf(content))) return undefined
  if (!flowKeyboardFree(content)) return `${name}: a "# keyboard:" line is "# keyboard: free".`
  if (flowChangesSeed(content)) return undefined
  return `${name}: a "# keyboard: free" line needs "# seed: <name> changes-data".`
}

/**
 * What the keyboard app was last told it types into, in `dumpsys input_method`: Android's own lines, the same for every
 * keyboard app. The part before them, the app's side, has no field as soon as Android has closed the connection.
 */
const SESSION =
  /^Input method service state for [\s\S]*?^\s*mInputStarted=(true|false)[\s\S]*?^\s*mInputEditorInfo:\s*\n\s*inputType=0x([0-9a-f]+)[\s\S]*?packageName=(\S+)/m

/**
 * The input type of the session, 0 when it is for no text field or its input has finished: Android goes on naming that
 * field. undefined when the answer has no session of the app.
 */
export function parseKeyboardSession(inputMethodDump: string): number | undefined {
  const [, started, inputType, packageName] = SESSION.exec(inputMethodDump) ?? []
  if (packageName !== APP_ID) return undefined
  return started === 'true' ? parseInt(inputType, 16) : 0
}

/**
 * 0 when the keyboard app holds no text field, else 1, as the flow's own exit status. On a screen without a field, one it
 * holds is gone or covered: Android has closed its connection, and some versions of Gboard (16.4.3, not 18.8.4) then take
 * Back for it.
 */
export function keyboardStatus(shell: Shell, flow: string): number {
  const session = parseKeyboardSession(shell('dumpsys input_method'))
  if (session === 0) {
    console.log(`${flow}: the keyboard app holds no text field.`)
    return 0
  }
  console.error(
    session === undefined
      ? `${flow} proves nothing: Could not read what the keyboard app holds.`
      : `${flow} FAILED: the keyboard app still holds a text field (input type 0x${session.toString(16)}) that is not on this screen.`
  )
  return 1
}
