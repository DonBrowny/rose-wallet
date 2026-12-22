import type { StatementFlowPurpose, StatementImportStep } from '@/hooks/use-statement-import-store'
import { importBackAction } from './import-back'

describe('importBackAction', () => {
  it.each<[StatementImportStep, ReturnType<typeof importBackAction>]>([
    [{ kind: 'pick', notice: null }, 'leave'],
    [{ kind: 'reading' }, 'start'],
    [{ kind: 'planning' }, 'start'],
    [{ kind: 'importing' }, 'ignore'],
    [{ kind: 'password', wrongPassword: false }, 'start'],
    [{ kind: 'unsupported-encryption' }, 'start'],
    [{ kind: 'choose-template', templates: [] }, 'start'],
    [{ kind: 'build-template' }, 'start'],
    [{ kind: 'summary', changed: false }, 'start'],
    [{ kind: 'review', changed: false }, 'summary'],
    [{ kind: 'merchants' }, 'done'],
    [{ kind: 'done' }, 'leave'],
    [{ kind: 'error', message: 'x' }, 'start'],
  ])('importing, %o goes to %s', (step, action) => {
    expect(importBackAction(step, 'import')).toBe(action)
  })

  it('leaves the builder when only building a template', () => {
    expect(importBackAction({ kind: 'build-template' }, 'template')).toBe('leave')
    expect(importBackAction({ kind: 'password', wrongPassword: true }, 'template')).toBe('start')
  })

  it.each<[StatementFlowPurpose]>([['import'], ['template']])(
    'steps back through the template builder, %s',
    (purpose) => {
      expect(importBackAction({ kind: 'build-template' }, purpose, 'save')).toBe('builder-columns')
      expect(importBackAction({ kind: 'build-template', startAt: 'columns' }, purpose, 'columns')).toBe(
        'builder-header'
      )
    }
  )
})
