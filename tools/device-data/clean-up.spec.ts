import { spawn } from 'child_process'
import * as path from 'path'

const MODULE = path.join(__dirname, 'clean-up.ts')

/** Runs this in a Node process of its own, with cleaningUp and stopOnSignals. Resolves to what it printed, and its code. */
function runNode(body: string, whenItSays?: { text: string; signal: NodeJS.Signals }) {
  const script = `import(${JSON.stringify(MODULE)}).then(async ({ cleaningUp, stopOnSignals }) => {
    stopOnSignals()
    const forever = () => new Promise(() => setInterval(() => {}, 1000))
    ${body}
  })`
  return new Promise<{ lines: string[]; code: number | null }>((resolve) => {
    const child = spawn(process.execPath, ['--no-warnings', '-e', script], { stdio: ['ignore', 'pipe', 'ignore'] })
    let output = ''
    child.stdout.on('data', (data) => {
      output += data
      if (whenItSays && output.includes(whenItSays.text)) child.kill(whenItSays.signal)
    })
    child.on('close', (code) => resolve({ lines: output.trim().split('\n'), code }))
  })
}

const NESTED = (work: string) =>
  `await cleaningUp(() => console.log('settings back'), () =>
     cleaningUp(() => console.log('server closed'), async () => { ${work} }))
   console.log('went on')`

describe('cleaningUp', () => {
  it('cleans up after the work, once, and goes on', async () => {
    const { lines, code } = await runNode(NESTED(''))

    expect(lines).toEqual(['server closed', 'settings back', 'went on'])
    expect(code).toBe(0)
  })

  it('cleans up, once, when the work throws', async () => {
    const { lines, code } = await runNode(NESTED(`throw new Error('no seed')`))

    expect(lines).toEqual(['server closed', 'settings back'])
    expect(code).not.toBe(0)
  })

  it('cleans up when an error comes from elsewhere, such as an answer of the message server', async () => {
    const { lines, code } = await runNode(NESTED(`setTimeout(() => { throw new Error('lost') }, 10); await forever()`))

    expect(lines.sort()).toEqual(['server closed', 'settings back'])
    expect(code).not.toBe(0)
  })

  it.each([
    ['SIGINT', 130],
    ['SIGTERM', 143],
    ['SIGHUP', 129],
  ] as const)('cleans up on %s, also in the middle of a wait', async (signal, expected) => {
    const { lines, code } = await runNode(NESTED(`console.log('waiting'); await forever()`), {
      text: 'waiting',
      signal,
    })

    expect(lines[0]).toBe('waiting')
    expect(lines.slice(1).sort()).toEqual(['server closed', 'settings back'])
    expect(code).toBe(expected)
  })

  it('does the other clean-up when one fails', async () => {
    const { lines, code } = await runNode(
      `await cleaningUp(() => { throw new Error('adb is gone') }, () =>
         cleaningUp(() => console.log('server closed'), async () => { console.log('waiting'); await forever() }))`,
      { text: 'waiting', signal: 'SIGINT' }
    )

    expect(lines).toEqual(['waiting', 'server closed'])
    expect(code).not.toBe(0)
  })
})
