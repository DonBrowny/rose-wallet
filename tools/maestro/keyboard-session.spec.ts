import { flowKeyboardFree, keyboardLineProblem, keyboardStatus, parseKeyboardSession } from './keyboard-session'

const APP = 'com.rosewallet.app'

/** The lines of `adb shell dumpsys input_method` that count, from the Pixel_9 on Message formats over the SMS review. */
function inputMethodDump(inputType: string, { packageName = APP, started = true } = {}): string {
  return `
Input method client state for android.view.inputmethod.InputMethodManager@960a535:
  mServedView=null
  mCurrentEditorInfo:
    inputType=0x1234 imeOptions=0x0 privateImeOptions=null
    packageName=${APP} autofillId=0 fieldId=0 fieldName=null

Input method service state for com.android.inputmethod.latin.LatinIME@660d60:
  mInputStarted=${started} mInputViewStarted=false mCandidatesViewStarted=false
  mInputEditorInfo:
    inputType=0x${inputType} imeOptions=0x6 privateImeOptions=null
    hintText=Search or add a category label=null
    packageName=${packageName} autofillId=1073741825 fieldId=2952 fieldName=null
`
}

describe('a "# keyboard: free" line', () => {
  const flow = (...header: string[]) => [...header, 'appId: com.rosewallet.app', '---', '- back'].join('\n')

  it('is read from the header', () => {
    expect(flowKeyboardFree(flow('# keyboard: free'))).toBe(true)
    expect(flowKeyboardFree(flow('# Back and the keyboard: free text'))).toBe(false)
    expect(flowKeyboardFree(`${flow()}\n# keyboard: free`)).toBe(false)
  })

  it.each([
    ['nothing without the line', flow('# seed: empty'), undefined],
    ['nothing on a load of its own', flow('# seed: empty changes-data', '# keyboard: free'), undefined],
    ['a seed it shares', flow('# seed: empty', '# keyboard: free'), /needs "# seed: <name> changes-data"/],
    ['another value', flow('# seed: empty changes-data', '# keyboard: held'), /is "# keyboard: free"/],
  ])('names %s', (_, content, problem) => {
    const found = keyboardLineProblem('a.yaml', content)

    if (problem) expect(found).toMatch(problem)
    else expect(found).toBeUndefined()
  })
})

describe('parseKeyboardSession', () => {
  it('reads what the keyboard app holds, not what the app has', () => {
    expect(parseKeyboardSession(inputMethodDump('84001'))).toBe(0x84001)
    expect(parseKeyboardSession(inputMethodDump('0'))).toBe(0)
  })

  it('does not count a field whose input has finished: Android still names it', () => {
    expect(parseKeyboardSession(inputMethodDump('84001', { started: false }))).toBe(0)
  })

  it.each([
    ['nothing', ''],
    ['a session of another app', inputMethodDump('0', { packageName: 'com.android.settings' })],
  ])('gives undefined for %s', (_, dump) => {
    expect(parseKeyboardSession(dump)).toBeUndefined()
  })
})

describe('keyboardStatus', () => {
  let log: jest.SpyInstance
  let error: jest.SpyInstance

  beforeEach(() => {
    log = jest.spyOn(console, 'log').mockImplementation(() => {})
    error = jest.spyOn(console, 'error').mockImplementation(() => {})
  })
  afterEach(() => jest.restoreAllMocks())

  it('is 0 for a keyboard app that holds no text field', () => {
    const shell = jest.fn(() => inputMethodDump('0'))

    expect(keyboardStatus(shell, 'a.yaml')).toBe(0)
    expect(shell.mock.calls).toEqual([['dumpsys input_method']])
    expect(log).toHaveBeenCalledWith('a.yaml: the keyboard app holds no text field.')
  })

  // Not a throw: the flows after it still run, and the runner still says where the output is.
  it.each([
    ['one that still holds one', inputMethodDump('84001'), 'still holds a text field (input type 0x84001)'],
    ['an answer it cannot read', '', 'Could not read what the keyboard app holds'],
  ])('is 1, and says why, for %s', (_, dump, message) => {
    expect(keyboardStatus(() => dump, 'a.yaml')).toBe(1)
    expect(error).toHaveBeenCalledWith(expect.stringContaining(message))
    expect(error).toHaveBeenCalledWith(expect.stringContaining('a.yaml'))
  })
})
