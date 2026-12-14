const STATEMENT_EXTENSIONS = ['.xls', '.xlsx', '.csv']

/** Whether a file name has an Excel or CSV extension, whatever its case. */
export function isStatementFileName(name: string): boolean {
  const lower = name.trim().toLowerCase()
  return STATEMENT_EXTENSIONS.some((extension) => lower.endsWith(extension))
}
