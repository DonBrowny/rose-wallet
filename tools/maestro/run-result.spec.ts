import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { failedFlows, flowTitle, hasPassed } from './run-result'

const steps = (...ends: [status: string, depth?: number][]) =>
  JSON.stringify(ends.map(([status, depth = 0]) => ({ command: {}, metadata: { status, depth } })))

describe('flowTitle', () => {
  it('is the name in the header, else the file name', () => {
    expect(flowTitle('home.yaml', "# name: no\nappId: a\nname: 'Home states'\n---\nname: no")).toBe('Home states')
    expect(flowTitle('home.yaml', 'appId: a\n---\n')).toBe('home')
  })
})

describe('hasPassed', () => {
  it('is true when every step ended well, or failed as an optional one', () => {
    expect(hasPassed(steps(['COMPLETED'], ['SKIPPED'], ['WARNED'], ['FAILED', 1]))).toBe(true)
  })

  it('is false for a failed step, one that was cut short, and no report', () => {
    expect(hasPassed(steps(['COMPLETED'], ['FAILED'], ['FAILED', 1]))).toBe(false)
    expect(hasPassed(steps(['COMPLETED'], ['RUNNING']))).toBe(false)
    expect(hasPassed('[]')).toBe(false)
    expect(hasPassed('[{')).toBe(false)
    expect(hasPassed(undefined)).toBe(false)
  })
})

describe('failedFlows', () => {
  const flows = [
    { file: 'home.yaml', title: 'Home' },
    { file: 'home-states.yaml', title: 'Home states' },
    { file: 'toast.yaml', title: 'Toast' },
  ]
  let folder: string
  const report = (title: string, content: string) => {
    const place = path.join(folder, '2026-12-29_041517', title)
    fs.mkdirSync(place, { recursive: true })
    fs.writeFileSync(path.join(place, 'commands.json'), content)
  }

  beforeEach(() => {
    folder = fs.mkdtempSync(path.join(os.tmpdir(), 'rose-wallet-run-result-'))
  })
  afterEach(() => fs.rmSync(folder, { recursive: true, force: true }))

  it('leaves out the flows that passed, and keeps one that never ran', () => {
    report('Home', steps(['COMPLETED']))
    report('Home states', steps(['FAILED']))
    expect(failedFlows(flows, folder)).toEqual(['home-states.yaml', 'toast.yaml'])
  })

  it('has all of them when Maestro failed and no flow says why', () => {
    for (const { title } of flows) report(title, steps(['COMPLETED']))
    expect(failedFlows(flows, folder)).toEqual(flows.map(({ file }) => file))
  })
})
