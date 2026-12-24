import { spawnSync } from 'child_process'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { parseStatusBarHeight, requireBaselineStatusBar } from './status-bar'

/** The lines of `adb shell dumpsys window` that name the status bar, from the Pixel_9. */
function windowDump(height: number, heightOfControl = height): string {
  return `
    mStatusBar=Window{6ccd0c1 u0 StatusBar}
        InsetsSource id=d32d0000 type=statusBars frame=[0,0][1080,${height}] visible=true flags= sideHint=TOP boundingRects=null
        InsetsSource id=d32d0005 type=mandatorySystemGestures frame=[0,0][1080,174] visible=true flags= sideHint=TOP boundingRects=null
        InsetsSource id=27 type=displayCutout frame=[0,0][1080,142] visible=true flags= sideHint=TOP boundingRects=null
        InsetsSourceControl: {d32d0000 mType=statusBars initiallyVisible mSurfacePosition=Point(0, 0) mInsetsHint=Insets{left=0, top=${height}, right=0, bottom=0}}
        mSource=InsetsSource id=d32d0000 type=statusBars frame=[0,0][1080,${heightOfControl}] visible=true flags= sideHint=TOP boundingRects=null
    mAttrs={(0,0)(fillx142) gr=TOP CENTER_VERTICAL sim={adjust=pan} layoutInDisplayCutoutMode=always ty=STATUS_BAR fmt=TRANSLUCENT
        InsetsFrameProvider: {id=#d32d0000, index=0, type=statusBars, source=FRAME, flags=[], insetsSize=Insets{left=0, top=137, right=0, bottom=0}}
`
}

const NO_STATUS_BAR = '    mStatusBar=null\n        InsetsSource id=27 type=displayCutout frame=[0,0][1080,142]\n'

describe('parseStatusBarHeight', () => {
  it.each([142, 137])('reads the height apps get (%i), not that of the cutout or of another rotation', (height) => {
    expect(parseStatusBarHeight(windowDump(height))).toBe(height)
  })

  it('reads the 0 of a system UI that is still starting', () => {
    expect(parseStatusBarHeight(windowDump(0))).toBe(0)
  })

  it.each([
    ['nothing', ''],
    ['no status bar', NO_STATUS_BAR],
    ['a line of another form', 'InsetsSource id=1 type=statusBars frame=Rect(0, 0 - 1080, 142)'],
    ['two heights, while it changes', windowDump(142, 137)],
  ])('gives undefined for %s', (_, dump) => {
    expect(parseStatusBarHeight(dump)).toBeUndefined()
  })
})

describe('requireBaselineStatusBar', () => {
  it('lets the height of the baselines pass', () => {
    const shell = jest.fn(() => windowDump(142))

    expect(() => requireBaselineStatusBar(shell, 'emulator-5554')).not.toThrow()
    expect(shell.mock.calls).toEqual([['dumpsys window']])
  })

  it('names both heights and the command that puts it right', () => {
    const check = () => requireBaselineStatusBar(() => windowDump(137), 'emulator-5554')

    expect(check).toThrow('The status bar of emulator-5554 is 137 px high, not 142 px.')
    expect(check).toThrow('adb -s emulator-5554 shell am crash com.android.systemui')
  })

  it('gives that command for an emulator only: on a phone it would close what its owner has open', () => {
    const check = () => requireBaselineStatusBar(() => windowDump(137), 'R5CT10ABCDE')

    expect(check).toThrow('The status bar of R5CT10ABCDE is 137 px high, not 142 px.')
    expect(check).toThrow('R5CT10ABCDE is not an emulator.')
    expect(check).not.toThrow('am crash')
    expect(check).not.toThrow('adb')
  })

  it('says what happened to the run', () => {
    const check = () => requireBaselineStatusBar(() => windowDump(137), 'emulator-5554', 'No baseline was replaced.')

    expect(check).toThrow('is 137 px high, not 142 px. No baseline was replaced.')
  })

  it('stops when it cannot tell', () => {
    expect(() => requireBaselineStatusBar(() => NO_STATUS_BAR, 'emulator-5554')).toThrow(
      'Could not read the height of the status bar of emulator-5554.'
    )
  })
})

// The runner itself, with an adb and a Maestro that only answer, and write down that they were called.
describe('pnpm test:visual', () => {
  let dir: string

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rose-wallet-status-bar-spec-'))
  })
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }))

  function script(name: string, body: string): string {
    const file = path.join(dir, name)
    fs.writeFileSync(file, `#!/bin/sh\n${body}\n`, { mode: 0o755 })
    return file
  }

  /** With `dumpAfter`, the status bar changes while Maestro runs. With `image`, Maestro saves one of that name. */
  function runVisual(dump: string, options: readonly string[], { dumpAfter = dump, image = '' } = {}) {
    fs.writeFileSync(path.join(dir, 'dump'), dump)
    fs.writeFileSync(path.join(dir, 'dump-after'), dumpAfter)
    script(
      'adb',
      `case "$*" in
        devices) printf 'List of devices attached\\nemulator-5554\\tdevice\\n' ;;
        '-s emulator-5554 shell dumpsys window') cat '${dir}/dump' ;;
        *) echo "unexpected: adb $*" >&2; exit 1 ;;
      esac`
    )
    const maestro = script(
      'maestro',
      `echo "$@" > '${dir}/maestro-ran'
      cp '${dir}/dump-after' '${dir}/dump'
      while [ $# -gt 0 ]; do
        if [ "$1" = --test-output-dir ] && [ -n '${image}' ]; then echo image > "$2/${image}"; fi
        shift
      done`
    )
    const result = spawnSync(
      process.execPath,
      ['--no-warnings', '--import', 'tsx', path.join(__dirname, 'main.ts'), 'visual', ...options],
      {
        encoding: 'utf8',
        env: { ...process.env, ANDROID_SERIAL: '', PATH: `${dir}:${process.env.PATH}`, MAESTRO_BIN: maestro },
      }
    )
    const ran = path.join(dir, 'maestro-ran')
    return { ...result, maestroArgs: fs.existsSync(ran) ? fs.readFileSync(ran, 'utf8') : undefined }
  }

  const jobs = [
    ['compares', []],
    ['records', ['--update']],
  ] as const

  it.each(jobs)(
    'stops before it %s anything on a short status bar',
    (_, options) => {
      const { status, stderr, maestroArgs } = runVisual(windowDump(137), ['about-view', ...options])

      expect(stderr).toContain('The status bar of emulator-5554 is 137 px high, not 142 px.')
      expect(status).toBe(1)
      expect(maestroArgs).toBeUndefined()
    },
    30_000
  )

  it.each(jobs)(
    'stops before it %s anything when the device does not name a height',
    (_, options) => {
      const { status, stderr, maestroArgs } = runVisual(NO_STATUS_BAR, ['about-view', ...options])

      expect(stderr).toContain('Could not read the height of the status bar of emulator-5554.')
      expect(status).toBe(1)
      expect(maestroArgs).toBeUndefined()
    },
    30_000
  )

  it.each(jobs)(
    '%s on the status bar of the baselines',
    (_, options) => {
      const { status, maestroArgs } = runVisual(windowDump(142), ['about-view', ...options])

      expect(maestroArgs).toMatch(/^--device emulator-5554 test .*about-view\.yaml/)
      expect(status).toBe(0)
    },
    30_000
  )

  // Its name has the form of a baseline, and is none of them.
  const image = 'spec-only--planted-light.png'
  const baseline = path.join(__dirname, '../../.maestro/visual/baselines', image)
  afterEach(() => fs.rmSync(baseline, { force: true }))

  it('replaces no baseline when the status bar changed while the images were recorded', () => {
    const { status, stderr, maestroArgs } = runVisual(windowDump(142), ['about-view', '--update'], {
      dumpAfter: windowDump(137),
      image,
    })

    expect(maestroArgs).toBeDefined()
    expect(stderr).toContain('is 137 px high, not 142 px. It changed while the images were recorded')
    expect(status).toBe(1)
    expect(fs.existsSync(baseline)).toBe(false)
  }, 30_000)

  it('replaces a baseline when it did not', () => {
    const { status } = runVisual(windowDump(142), ['about-view', '--update'], { image })

    expect(status).toBe(0)
    expect(fs.readFileSync(baseline, 'utf8')).toBe('image\n')
  }, 30_000)
})
