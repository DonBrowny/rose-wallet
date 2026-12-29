import * as fs from 'fs'
import * as path from 'path'
import {
  deviceLineProblem,
  flowChangesSeed,
  flowDevice,
  flowFiles,
  flowSeed,
  flowShare,
  flowSms,
  flowThen,
  groupFlowsBySeed,
  isBaselineName,
  maestroArgs,
  rerunCommand,
  selectFlows,
  shareLineProblem,
  smsLineProblem,
} from './maestro-cli'

describe('selectFlows', () => {
  const files = ['category-tile.yaml', '_check-story.yaml', 'budget-input.yaml', 'README.md', 'baselines']

  it('runs every top-level flow when no filter is given, and never a subflow', () => {
    expect(selectFlows(files)).toEqual(['budget-input.yaml', 'category-tile.yaml'])
    expect(selectFlows(files, 'all')).toEqual(['budget-input.yaml', 'category-tile.yaml'])
  })

  it('runs the flows that start with one of the prefixes', () => {
    expect(selectFlows(files, 'category')).toEqual(['category-tile.yaml'])
    expect(selectFlows(files, 'budget, category-tile')).toEqual(['budget-input.yaml', 'category-tile.yaml'])
  })

  it('runs one flow alone by its whole file name', () => {
    const home = ['home.yaml', 'home-seeded.yaml', 'home-view.yaml']
    expect(selectFlows(home, 'home')).toHaveLength(3)
    expect(selectFlows(home, 'home.yaml')).toEqual(['home.yaml'])
  })

  it('does not run a subflow named by its prefix', () => {
    expect(selectFlows(files, '_check')).toEqual([])
  })
})

describe('rerunCommand', () => {
  it('names each flow by its whole file name, with the same device and port', () => {
    const flows = ['home.yaml', 'toast.yaml']
    expect(rerunCommand({ job: 'screens', flows, serial: 'emulator-5554', port: 8222 })).toBe(
      'pnpm test:screens home.yaml,toast.yaml -s emulator-5554 --port 8222'
    )
    expect(rerunCommand({ job: 'visual', flows, record: true })).toBe('pnpm test:visual:update home.yaml,toast.yaml')
  })
})

describe('maestroArgs', () => {
  it('runs the flows on the device', () => {
    expect(maestroArgs({ flows: ['a.yaml', 'b.yaml'], serial: 'emulator-5554' })).toEqual([
      '--device',
      'emulator-5554',
      'test',
      'a.yaml',
      'b.yaml',
    ])
  })

  it('passes the Metro port, for the flows that restart the app', () => {
    expect(maestroArgs({ flows: ['a.yaml'], port: 8083 })).toEqual(['test', '-e', 'METRO_PORT=8083', 'a.yaml'])
  })

  it('passes where a flow has its messages sent', () => {
    expect(maestroArgs({ flows: ['a.yaml'], smsUrl: 'http://127.0.0.1:5000' })).toEqual([
      'test',
      '-e',
      'SMS_URL=http://127.0.0.1:5000',
      'a.yaml',
    ])
  })

  it('records into the output folder', () => {
    expect(maestroArgs({ flows: ['a.yaml'], record: true, testOutputDir: '/tmp/out' })).toEqual([
      'test',
      '-e',
      'RECORD=true',
      '--test-output-dir',
      '/tmp/out',
      'a.yaml',
    ])
  })
})

describe('a share line', () => {
  const flow = (...header: string[]) => `${header.join('\n')}\n---\n# share: in-the-steps.png\n- tapOn: x`

  it('names the images, of the header only', () => {
    expect(flowShare(flow('# share: a.png'))).toEqual(['a.png'])
    expect(flowShare(flow('# share: a.png,screen'))).toEqual(['a.png', 'screen'])
    expect(flowShare(flow('# seed: empty'))).toEqual([])
  })

  it('needs a seed of its own, so that the flow runs alone', () => {
    expect(shareLineProblem('a.yaml', flow('# share: a.png', '# seed: empty changes-data'))).toBeUndefined()
    expect(shareLineProblem('a.yaml', flow('# seed: empty'))).toBeUndefined()
    const problem = 'a.yaml: a "# share:" line needs "# seed: <name> changes-data".'
    expect(shareLineProblem('a.yaml', flow('# share: a.png', '# seed: empty'))).toBe(problem)
    expect(shareLineProblem('a.yaml', flow('# share: a.png'))).toBe(problem)
  })

  it('tells the flow where to ask for a share', () => {
    expect(maestroArgs({ flows: ['a.yaml'], shareUrl: 'http://127.0.0.1:5001' })).toEqual([
      'test',
      '-e',
      'SHARE_URL=http://127.0.0.1:5001',
      'a.yaml',
    ])
  })

  it('is in no flow with a problem, and names images that are there', () => {
    const dir = path.join(__dirname, '../../.maestro/screens')
    for (const name of fs.readdirSync(dir).filter((file) => file.endsWith('.yaml'))) {
      const content = fs.readFileSync(path.join(dir, name), 'utf8')
      expect(shareLineProblem(name, content)).toBeUndefined()
      for (const file of flowShare(content).filter((image) => image !== 'screen'))
        expect(fs.existsSync(path.join(__dirname, '../../.maestro/files/screenshots', file))).toBe(true)
    }
  })
})

describe('isBaselineName', () => {
  it.each(['atoms-categorytile--palette-light.png', 'atoms-categorytile--legacy-names-extraDark.png'])(
    'takes %s',
    (name) => {
      expect(isBaselineName(name)).toBe(true)
    }
  )

  it.each(['screenshot-❌-1712345.png', 'atoms-categorytile--palette-sepia.png', 'palette-light.png'])(
    'leaves %s out',
    (name) => {
      expect(isBaselineName(name)).toBe(false)
    }
  )
})

describe('flowSeed', () => {
  it('reads the seed line of the header', () => {
    expect(flowSeed('# Home on a seed\n#\n# seed: standard\nappId: com.rosewallet.app\n---\n- back\n')).toBe('standard')
  })

  it('is undefined for a flow with no seed line', () => {
    expect(flowSeed('# Home\nappId: com.rosewallet.app\n---\n- back\n')).toBeUndefined()
  })

  it('does not read a seed line among the steps', () => {
    expect(flowSeed('appId: com.rosewallet.app\n---\n# seed: standard\n- back\n')).toBeUndefined()
  })

  it('reads the seed of a flow that changes the data', () => {
    expect(flowSeed('# seed: standard changes-data\nappId: com.rosewallet.app\n---\n- back\n')).toBe('standard')
  })
})

describe('flowChangesSeed', () => {
  it('is true for a seed line marked changes-data', () => {
    expect(flowChangesSeed('# seed: standard changes-data\nappId: com.rosewallet.app\n---\n- back\n')).toBe(true)
  })

  it('is false for a plain seed line, or none', () => {
    expect(flowChangesSeed('# seed: standard\nappId: com.rosewallet.app\n---\n- back\n')).toBe(false)
    expect(flowChangesSeed('appId: com.rosewallet.app\n---\n- back\n')).toBe(false)
  })
})

describe('flowFiles', () => {
  it('reads the folders of the files line of the header', () => {
    expect(flowFiles('# files: statements\nappId: com.rosewallet.app\n---\n- back\n')).toEqual(['statements'])
    expect(flowFiles('# files: statements,photos\nappId: com.rosewallet.app\n---\n')).toEqual(['statements', 'photos'])
  })

  it('is empty with no files line, or one among the steps', () => {
    expect(flowFiles('appId: com.rosewallet.app\n---\n- back\n')).toEqual([])
    expect(flowFiles('appId: com.rosewallet.app\n---\n# files: statements\n')).toEqual([])
  })
})

describe('flowSms', () => {
  it('reads the sms line of the header', () => {
    expect(flowSms('# sms: bank-messages\nappId: com.rosewallet.app\n---\n- back\n')).toEqual({
      set: 'bank-messages',
      whileOpen: false,
    })
  })

  it('reads that the flow has them sent while the app is open', () => {
    expect(flowSms('# sms: bank-messages while-open\nappId: com.rosewallet.app\n---\n- back\n')).toEqual({
      set: 'bank-messages',
      whileOpen: true,
    })
  })

  it('is undefined with no sms line, or one among the steps', () => {
    expect(flowSms('appId: com.rosewallet.app\n---\n- back\n')).toBeUndefined()
    expect(flowSms('appId: com.rosewallet.app\n---\n# sms: bank-messages\n')).toBeUndefined()
  })
})

describe('smsLineProblem', () => {
  const flow = (...lines: string[]) => `${lines.join('\n')}\nappId: com.rosewallet.app\n---\n- back\n`

  it('has none for a flow with a seed, or with no messages', () => {
    expect(smsLineProblem('a.yaml', flow('# seed: empty', '# sms: bank-messages'))).toBeUndefined()
    expect(
      smsLineProblem('a.yaml', flow('# seed: empty changes-data', '# sms: bank-messages while-open'))
    ).toBeUndefined()
    expect(smsLineProblem('a.yaml', flow('# Home'))).toBeUndefined()
  })

  it('names a flow with messages and no seed: nothing would start the app again', () => {
    expect(smsLineProblem('a.yaml', flow('# sms: bank-messages'))).toBe(
      'a.yaml: a "# sms:" line needs a "# seed: <name>" line too.'
    )
  })

  it('names a flow that has its messages sent while it shares its run', () => {
    expect(smsLineProblem('a.yaml', flow('# seed: empty', '# sms: bank-messages while-open'))).toBe(
      'a.yaml: "# sms: bank-messages while-open" needs "# seed: <name> changes-data".'
    )
  })
})

describe('flowDevice', () => {
  it('reads the settings of the device line of the header', () => {
    expect(flowDevice('# device: night=yes nav=threebutton\nappId: com.rosewallet.app\n---\n- back\n')).toEqual({
      night: 'yes',
      nav: 'threebutton',
    })
  })

  it('is empty with no device line, or one among the steps', () => {
    expect(flowDevice('appId: com.rosewallet.app\n---\n# device: night=yes\n')).toEqual({})
  })
})

describe('flowThen', () => {
  it('reads the settings and the second flow', () => {
    expect(flowThen('# then: font=1.3 _second.yaml\nappId: com.rosewallet.app\n---\n- back\n')).toEqual({
      settings: { font: '1.3' },
      flow: '_second.yaml',
    })
  })

  it('is undefined with no such line, or one among the steps', () => {
    expect(flowThen('appId: com.rosewallet.app\n---\n# then: font=1.3 _second.yaml\n')).toBeUndefined()
  })
})

describe('deviceLineProblem', () => {
  const flow = (...lines: string[]) => `${lines.join('\n')}\nappId: com.rosewallet.app\n---\n- back\n`
  const problem = (...lines: string[]) => deviceLineProblem('a.yaml', flow(...lines))

  it('has none for a flow with a load of its own, or that leaves the phone alone', () => {
    expect(problem('# seed: empty changes-data', '# device: night=yes')).toBeUndefined()
    expect(problem('# seed: empty changes-data', '# then: font=1.3 _second.yaml')).toBeUndefined()
    expect(problem('# seed: empty')).toBeUndefined()
  })

  it.each([
    ['# device: night=yes', '# seed: empty'],
    ['# then: font=1.3 _second.yaml', '# Home'],
  ])('names a flow with no load of its own: %s, %s', (...lines) => {
    expect(problem(...lines)).toBe('a.yaml: a "# device:" or "# then:" line needs "# seed: <name> changes-data".')
  })

  it('names a setting it does not know, before anything is sent to the device', () => {
    expect(problem('# seed: empty changes-data', '# device: volume=3')).toBe(
      'a.yaml: Unknown device setting "volume=3".'
    )
  })

  it('names a then line with no second flow', () => {
    expect(problem('# seed: empty changes-data', '# then: font=1.3')).toBe(
      'a.yaml: a "# then:" line is "# then: <setting>=<value> _<flow>.yaml".'
    )
  })
})

describe('the screen flows', () => {
  const dir = path.join(__dirname, '../../.maestro/screens')
  const flows = selectFlows(fs.readdirSync(dir)).map((name) => ({
    name,
    content: fs.readFileSync(path.join(dir, name), 'utf8'),
  }))

  it('have header lines that work', () => {
    expect(
      flows.flatMap(({ name, content }) => [smsLineProblem(name, content), deviceLineProblem(name, content)].flat())
    ).toEqual(flows.flatMap(() => [undefined, undefined]))
  })

  it('name second flows that exist', () => {
    const seconds = flows.flatMap(({ content }) => flowThen(content)?.flow ?? [])

    expect(seconds.length).toBeGreaterThan(0)
    expect(seconds.filter((name) => !fs.existsSync(path.join(dir, name)))).toEqual([])
  })
})

describe('the scripts that run the flows', () => {
  // The tsx command ends the runner by force when a signal finds it waiting for adb, before it has put anything back.
  it('start Node themselves, not through the tsx command', () => {
    const { scripts } = JSON.parse(fs.readFileSync(path.join(__dirname, '../../package.json'), 'utf8'))
    const runners = Object.values<string>(scripts).filter((script) => script.includes('tools/maestro/main.ts'))

    expect(runners).toHaveLength(3)
    for (const script of runners) expect(script).toMatch(/^node .*--import tsx tools/)
  })
})

describe('groupFlowsBySeed', () => {
  it('runs the flows without a seed first, together, then one group per seed', () => {
    expect(
      groupFlowsBySeed([
        { name: 'home-pace-under.yaml', seed: 'pace-under' },
        { name: 'home-seeded.yaml', seed: 'standard' },
        { name: 'home.yaml' },
        { name: 'home-states.yaml' },
        { name: 'other-seeded.yaml', seed: 'standard' },
      ])
    ).toEqual([
      { flows: ['home.yaml', 'home-states.yaml'] },
      { seed: 'pace-under', flows: ['home-pace-under.yaml'] },
      { seed: 'standard', flows: ['home-seeded.yaml', 'other-seeded.yaml'] },
    ])
  })

  it('runs each flow that changes the data alone, on a fresh load, after the flows that share its seed', () => {
    expect(
      groupFlowsBySeed([
        { name: 'expense-edit-seeded.yaml', seed: 'standard', changesData: true },
        { name: 'expenses-seeded.yaml', seed: 'standard' },
        { name: 'home-seeded.yaml', seed: 'standard' },
      ])
    ).toEqual([
      { seed: 'standard', flows: ['expenses-seeded.yaml', 'home-seeded.yaml'] },
      { seed: 'standard', flows: ['expense-edit-seeded.yaml'] },
    ])
  })

  it('has no empty group', () => {
    expect(groupFlowsBySeed([{ name: 'home-seeded.yaml', seed: 'standard' }])).toEqual([
      { seed: 'standard', flows: ['home-seeded.yaml'] },
    ])
  })
})
