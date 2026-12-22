/** "CSV" for a .csv file, "Excel" for any other statement (.xls, .xlsx). */
export function statementFileKind(name: string): 'Excel' | 'CSV' {
  return name.trim().toLowerCase().endsWith('.csv') ? 'CSV' : 'Excel'
}
