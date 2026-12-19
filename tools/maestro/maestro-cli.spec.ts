import { isBaselineName, maestroArgs, selectFlows } from './maestro-cli'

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
