import { flowSeed, groupFlowsBySeed, isBaselineName, maestroArgs, selectFlows } from './maestro-cli'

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

  it('has no empty group', () => {
    expect(groupFlowsBySeed([{ name: 'home-seeded.yaml', seed: 'standard' }])).toEqual([
      { seed: 'standard', flows: ['home-seeded.yaml'] },
    ])
  })
})
