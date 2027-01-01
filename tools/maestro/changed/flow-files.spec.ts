import { commonTestIds, readFlow } from './flow-files'

const FILES: Record<string, string> = {
  '.maestro/screens/shared.yaml': `# It does not open 'rosewallet://history'.
# seed: review changes-data
# sms: bank
# files: statements
# share: screen,receipt.png
# then: night=yes _dark.yaml
appId: com.rosewallet.app
---
- runFlow: ../common/open-home.yaml
- runFlow:
    file: _scan.yaml
    env:
      FILE: other.csv
- openLink: 'rosewallet://expense/1?tab=2'
- runFlow:
    file: ../common/show-story.yaml
    env:
      STORY: organisms-homeview--no-budget
- openLink: 'rosewallet://gallery?story=atoms-button--sizes&theme=light'
`,
  '.maestro/screens/_scan.yaml': `appId: com.rosewallet.app
---
- tapOn:
    id: 'home-add'
- tapOn: 'Scan SMS'
- assertVisible:
    id: "review-item-0"
    text: 'It''s here'
- runScript:
    file: ../common/sms.js
`,
  '.maestro/screens/_dark.yaml': `appId: com.rosewallet.app
---
- openLink: rosewallet:///settings
`,
  '.maestro/common/open-home.yaml': `appId: com.rosewallet.app
---
- openLink: 'rosewallet:///'
- extendedWaitUntil:
    visible:
      id: 'home-add'
`,
  '.maestro/common/show-story.yaml':
    'appId: com.rosewallet.app\n---\n- openLink: "rosewallet://gallery?story=${STORY}"\n',
  '.maestro/common/sms.js': 'http.get(SMS_URL)',
}

describe('readFlow', () => {
  const flow = readFlow('.maestro/screens/shared.yaml', (file) => FILES[file])

  it('has every file the flow runs, also after it and through its subflows', () => {
    expect(flow.files[0]).toBe('.maestro/screens/shared.yaml')
    expect(flow.files.toSorted()).toEqual(Object.keys(FILES).sort())
  })

  it('has what the runner gives it', () => {
    expect(flow).toMatchObject({ seed: 'review', smsSets: ['bank'], folders: ['statements'], sharesImages: true })
    expect(flow.fileNames).toEqual(['other.csv', 'screen', 'receipt.png'])
  })

  it('has the stories, links, testIDs and texts of its own steps, not of comments or common subflows', () => {
    expect(flow.stories).toEqual(['organisms-homeview--no-budget', 'atoms-button--sizes'])
    expect(flow.links.toSorted()).toEqual(['expense/1', 'settings'])
    expect(flow.testIds).toEqual(['home-add', 'review-item-0'])
    expect(flow.texts).toEqual(['Scan SMS', "It's here"])
  })

  it('takes the route of a link that ends in an expression of the env', () => {
    const step = `---\n- openLink: "rosewallet://dev/receipt-files\${typeof QUERY === 'undefined' ? '' : QUERY}"\n`
    expect(readFlow('a/b.yaml', (file) => (file === 'a/b.yaml' ? step : undefined)).links).toEqual([
      'dev/receipt-files',
    ])
    const value = '---\n- openLink: "rosewallet://expense/${EXPENSE}"\n'
    expect(readFlow('a/b.yaml', (file) => (file === 'a/b.yaml' ? value : undefined)).links).toEqual(['expense/1'])
  })

  it('keeps a subflow that is not there, so removing it still counts', () => {
    const { files } = readFlow('a/b.yaml', (file) => (file === 'a/b.yaml' ? '---\n- runFlow: _gone.yaml' : undefined))
    expect(files).toEqual(['a/b.yaml', 'a/_gone.yaml'])
  })
})

it('commonTestIds has the testIDs every flow passes', () => {
  expect([...commonTestIds([FILES['.maestro/common/open-home.yaml']])]).toEqual(['home-add'])
})
