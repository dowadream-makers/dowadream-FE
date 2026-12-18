// 병원 기록(엑셀·CSV)이나 하루 기록으로 "한 분 진료 시간"(의사 한 명이 환자 한 명 보는 평균 분)을 계산.
// 파일 내용은 브라우저 안에서만 쓰고, 서버에는 결과 숫자만 보낸다 (설계: docs/superpowers/specs/2026-12-18-hospital-page-design.md).

/** 표에서 각 정보가 몇 번째 칸인지 (0부터). 없는 정보는 빠짐 */
export type ColumnMap = { date?: number; reception?: number; start?: number; end?: number }

export type ConsultResult = {
  avgConsultMin: number | null // 계산할 수 있는 줄이 없으면 null
  count: number // 계산에 쓴 환자 수
  skipped: number // 못 읽었거나 0분 이하·3시간 넘어 뺀 줄 수
  from: string | null // YYYY-MM-DD
  to: string | null
  actualWaitMin: number | null // 접수 → 진료 시작 평균 (접수 칸이 있을 때만, 참고용)
  noDate: boolean // 시작 시각만 있는데 날짜를 알 수 없어 계산하지 않음
}

const MAX_MIN = 180
const round1 = (n: number) => Math.round(n * 10) / 10
const EXCEL_EPOCH = Date.UTC(1899, 11, 30)

/** 하루 중 몇 분째인지. "09:30", "오후 2:10", "2026-11-01 09:30", 엑셀 일련번호(0.375, 46327.5), Date */
export function parseTime(v: unknown): number | null {
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v.getHours() * 60 + v.getMinutes()
  if (typeof v === 'number') {
    if (!isFinite(v) || v < 0) return null
    const frac = v - Math.floor(v)
    return Math.floor(Math.round(frac * 86400) / 60) // 초 단위로 반올림 (정밀도 낮게 저장된 엑셀 시각)
  }
  if (typeof v !== 'string') return null
  const m = v.match(/(\d{1,2}):(\d{2})/)
  if (!m) return null
  let h = Number(m[1])
  const min = Number(m[2])
  if (/오후|pm/i.test(v) && h < 12) h += 12
  if (/오전|am/i.test(v) && h === 12) h = 0
  return h < 24 && min < 60 ? h * 60 + min : null
}

/** YYYY-MM-DD. "2026-11-01", "2026.11.1", "20261101", 엑셀 일련번호, Date. 없는 날짜면 null */
export function parseDate(v: unknown): string | null {
  const pad = (n: number) => String(n).padStart(2, '0')
  const ok = (y: number, m: number, d: number) => (y >= 1900 && m >= 1 && m <= 12 && d >= 1 && d <= 31 ? `${y}-${pad(m)}-${pad(d)}` : null)
  if (v instanceof Date) return isNaN(v.getTime()) ? null : ok(v.getFullYear(), v.getMonth() + 1, v.getDate())
  if (typeof v === 'number') {
    if (!isFinite(v) || v < 1) return null
    if (v >= 10_000_000) return parseDate(String(Math.floor(v))) // 20261101처럼 숫자로 적은 날짜
    const d = new Date(EXCEL_EPOCH + Math.floor(v) * 86400000)
    return ok(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate())
  }
  if (typeof v !== 'string') return null
  const m = v.match(/(\d{4})[-./]\s?(\d{1,2})[-./]\s?(\d{1,2})/) ?? v.match(/^(\d{4})(\d{2})(\d{2})/)
  return m ? ok(Number(m[1]), Number(m[2]), Number(m[3])) : null
}

/** 칸 이름으로 미리 고르기. 사람이 화면에서 바꿀 수 있다 */
export function guessColumns(headers: string[]): ColumnMap {
  const map: ColumnMap = {}
  const rules: [keyof ColumnMap, RegExp][] = [
    ['date', /날짜|일자|진료일|date/i],
    ['reception', /접수|reception|regist/i],
    ['end', /종료|끝|완료|퇴실|end/i],
    ['start', /시작|입실|호출|진료\s*시각|start/i],
  ]
  const used = new Set<number>()
  for (const [key, re] of rules) {
    const i = headers.findIndex((h, idx) => !used.has(idx) && re.test(String(h ?? '')))
    if (i >= 0) {
      map[key] = i
      used.add(i)
    }
  }
  return map
}

const isBlank = (row: unknown[]) => row.every((c) => c === null || c === undefined || String(c).trim() === '')

/**
 * 시작·끝 칸이 있으면 환자별 (끝 − 시작) 평균.
 * 시작만 있으면 날짜별 (마지막 시작 − 첫 시작) × 의사 수 ÷ (그날 환자 수 − 1), 날짜들을 합쳐서.
 */
export function computeFromRows(rows: unknown[][], map: ColumnMap, doctors: number): ConsultResult {
  const docs = Math.max(1, Math.round(doctors) || 1)
  const at = (row: unknown[], i?: number) => (i === undefined ? undefined : row[i])
  const dates: string[] = []
  const waits: number[] = []
  let skipped = 0
  let count = 0
  let total = 0 // 분 합 (pair) 또는 간격 분 합 (daily)
  let gaps = 0 // daily: 간격 수
  const byDay = new Map<string, number[]>()

  for (const row of rows) {
    if (!row || isBlank(row)) continue
    const start = parseTime(at(row, map.start))
    // 날짜 칸이 없거나 못 읽으면 "2026-11-01 09:30"처럼 시작 칸에 붙은 날짜를 씀
    const date = parseDate(at(row, map.date)) ?? parseDate(at(row, map.start)) ?? ''
    if (start === null) {
      skipped++
      continue
    }
    if (map.reception !== undefined) {
      const rec = parseTime(at(row, map.reception))
      if (rec !== null && start - rec >= 0 && start - rec <= MAX_MIN) waits.push(start - rec)
    }
    if (map.end !== undefined) {
      const end = parseTime(at(row, map.end))
      const d = end === null ? -1 : end - start
      if (d <= 0 || d > MAX_MIN) {
        skipped++
        continue
      }
      total += d
      count++
      if (date) dates.push(date)
    } else {
      byDay.set(date, [...(byDay.get(date) ?? []), start])
    }
  }

  let noDate = false
  if (map.end === undefined) {
    // 날짜를 모르는 줄은 어느 날인지 몰라 하루 간격 계산에 못 씀
    const undated = byDay.get('')?.length ?? 0
    skipped += undated
    byDay.delete('')
    noDate = undated > 0 && byDay.size === 0
    for (const [date, starts] of byDay) {
      if (starts.length < 2) {
        skipped += starts.length
        continue
      }
      starts.sort((a, b) => a - b)
      total += (starts[starts.length - 1] - starts[0]) * docs
      gaps += starts.length - 1
      count += starts.length
      if (date) dates.push(date)
    }
  }

  dates.sort()
  const divisor = map.end === undefined ? gaps : count
  return {
    avgConsultMin: divisor > 0 ? round1(total / divisor) : null,
    count,
    skipped,
    from: dates[0] ?? null,
    to: dates[dates.length - 1] ?? null,
    actualWaitMin: waits.length ? round1(waits.reduce((a, b) => a + b, 0) / waits.length) : null,
    noDate,
  }
}

/** 하루 기록: 진료한 시간(분) × 의사 수 ÷ 환자 수 */
export function fromDaily(patients: number, minutes: number, doctors: number): number | null {
  if (!(patients > 0) || !(minutes > 0)) return null
  return round1((minutes * Math.max(1, doctors || 1)) / patients)
}
