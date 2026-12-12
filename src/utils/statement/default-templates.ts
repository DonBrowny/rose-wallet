import templates from './default-templates.json'
import type { StatementTemplate } from './types'

/** Templates bundled with the app. Users add their own on top of these. */
export const defaultTemplates = templates as StatementTemplate[]
