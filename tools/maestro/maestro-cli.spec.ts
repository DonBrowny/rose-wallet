import {
  flowChangesSeed,
  flowFiles,
  flowSeed,
  flowSms,
  groupFlowsBySeed,
  isBaselineName,
  maestroArgs,
  selectFlows,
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

  it('does not run a subflow named by its prefix', () => {
    expect(selectFlows(files, '_check')).toEqual([])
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
