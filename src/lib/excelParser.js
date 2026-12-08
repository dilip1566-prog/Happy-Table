import * as XLSX from 'xlsx'

/**
 * Reads an Excel file (.xlsx, .xls, .csv) and converts the first sheet
 * into tab-delimited text ready for the menu importer.
 */
export async function parseExcelFile(file) {
  const buffer = await file.arrayBuffer()
  const workbook = XLSX.read(buffer, { type: 'array' })
  const sheetNames = workbook.SheetNames || []
  if (!sheetNames.length) throw new Error('No sheets found in this Excel file.')

  const firstSheet = sheetNames[0]
  const worksheet = workbook.Sheets[firstSheet]
  const tsv = XLSX.utils.sheet_to_csv(worksheet, { FS: '\t' })

  return {
    workbook,
    sheetNames,
    activeSheet: firstSheet,
    tsv,
    fileName: file.name,
    fileSize: file.size,
  }
}

/**
 * Switch to another sheet in the same workbook.
 */
export function extractSheetTsv(workbook, sheetName) {
  const worksheet = workbook.Sheets[sheetName]
  if (!worksheet) return ''
  return XLSX.utils.sheet_to_csv(worksheet, { FS: '\t' })
}
