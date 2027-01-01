import { normalizeLabel } from '@/utils/statement/normalize-label'
import type { StatementColumnRole, StatementTemplate } from '@/utils/statement/types'

/**
 * The headings the templates there are already name, with their roles, as `normalizeLabel()` writes them (#286).
 * Null is a heading with two roles in two templates of the same group: it is not known, and the fixed words decide.
 */
export interface KnownHeadings {
  /** From the user's own templates, the copies of built-in ones among them. They go first. */
  own: ReadonlyMap<string, StatementColumnRole | null>
  /** From the built-in templates that no copy of the user's replaces. */
  builtIn: ReadonlyMap<string, StatementColumnRole | null>
}

export const NO_KNOWN_HEADINGS: KnownHeadings = { own: new Map(), builtIn: new Map() }

function headingsOf(templates: readonly StatementTemplate[]): Map<string, StatementColumnRole | null> {
  const headings = new Map<string, StatementColumnRole | null>()
  for (const template of templates) {
    for (const column of template.columns) {
      const label = normalizeLabel(column.header)
      if (!label) continue
      const known = headings.get(label)
      if (known === undefined) headings.set(label, column.role)
      else if (known !== column.role) headings.set(label, null)
    }
  }
  return headings
}

/** Each column of a template is a heading with its role. Nothing is stored: they are read from the templates. */
export function knownHeadings(own: readonly StatementTemplate[], builtIn: readonly StatementTemplate[]): KnownHeadings {
  return { own: headingsOf(own), builtIn: headingsOf(builtIn) }
}

/**
 * Where a heading's role comes from: 'own' or 'built-in' with the role a template gives it, or null when no template
 * decides and the fixed words do. A heading the user's own templates disagree about is left to the fixed words, also
 * when a built-in template has it.
 */
export function knownRole(
  known: KnownHeadings,
  label: string
): { role: StatementColumnRole; from: 'own' | 'built-in' } | null {
  if (known.own.has(label)) {
    const role = known.own.get(label)
    return role ? { role, from: 'own' } : null
  }
  const role = known.builtIn.get(label)
  return role ? { role, from: 'built-in' } : null
}
