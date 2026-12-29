import type { ColumnMap } from './consultCalc'

const COLUMNS_KEY = 'dowadream.hospitalColumns'

/** 같은 칸 이름 파일이면 지난번에 고른 칸 배치를 다시 씀 (이 브라우저에만 저장) */
export function savedColumns(headers: string[]): ColumnMap | null {
  try {
    const saved = JSON.parse(localStorage.getItem(COLUMNS_KEY) ?? 'null') as {
      headers: string[]
      map: ColumnMap
    } | null
    return saved && saved.headers.join('|') === headers.join('|') ? saved.map : null
  } catch {
    return null
  }
}

export function saveColumns(headers: string[], map: ColumnMap) {
  try {
    localStorage.setItem(COLUMNS_KEY, JSON.stringify({ headers, map }))
  } catch {
    // 저장하지 못하면 다음에 칸을 다시 고르면 됨
  }
}

/** 엑셀·CSV를 브라우저 안에서만 읽어 첫 시트를 표(행 배열)로. 서버로 보내지 않음 */
export async function readTable(file: File): Promise<unknown[][]> {
  const XLSX = await import('xlsx')
  const buf = await file.arrayBuffer()
  let wb
  if (/\.csv$/i.test(file.name)) {
    let text: string
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(buf)
    } catch {
      text = new TextDecoder('euc-kr').decode(buf) // 한글 윈도우에서 저장한 CSV
    }
    wb = XLSX.read(text.replace(/^\uFEFF/, ''), { type: 'string', raw: true })
  } else {
    wb = XLSX.read(buf, { type: 'array' })
  }
  const ws = wb.Sheets[wb.SheetNames[0]]
  return ws
    ? XLSX.utils.sheet_to_json<unknown[]>(ws, {
        header: 1,
        raw: true,
        defval: '',
      })
    : []
}
